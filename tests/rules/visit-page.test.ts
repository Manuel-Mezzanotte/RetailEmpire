// La scheda di un cliente del quartiere (CL-129), nelle voci che le regole sanno già: chi è, con che cosa è venuto, che cosa fa, e la sua lista.
// Soddisfazione, pazienza e pensieri arrivano dopo: finché non si contano sono vuoti, e la scheda non li mostra. Per questo nei nomi CL-129 non c'è ancora.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PAPER_BAGS } from '../../src/catalog'
import { openReady } from '../../src/ready'
import { advance, readPage, snapshot, type State } from '../../src/rules'
import { closeNow } from '../../src/rules/hours/opening'
import type { PartyState, PersonState } from '../../src/rules/state'
import { cellNumber } from '../../src/shared/basics'
import { whoIs } from '../../src/shared/names'
import type { CheckoutPage } from '../../src/shared/pages/checkout'
import type { CustomerPage, Visit } from '../../src/shared/pages/customer'
import { at, must, newShop, pass } from './shop'
import { toShelf } from './stock'
import { come, comesFor, sala, shopper } from './visits'

const party = (state: State, more: Partial<PartyState> = {}): PartyState => ({ people: 3, travel: 'foot', budget: 7_200, carrier: 'hand', errand: null, came: state.now, entered: state.now, paid: null, joined: null, out: null, ...more })
const pageOf = (state: State, { id }: PersonState): CustomerPage | null => readPage(state, { page: 'customer', of: id }) as CustomerPage | null
const visitOf = (state: State, person: PersonState): Visit => { const page = pageOf(state, person); assert.ok(page?.visit); return page.visit }

test('SC-65: dall’arrivo all’uscita la scheda dice che cosa fa, la lista con ciò che ha trovato, quanti pezzi se erano meno di quelli che voleva, e quanto gli costano', () => {
  const { state, ids: [rice] } = sala([4, 'rice', 1], [7, 'penne', 30], [9, 'salt', 0]), till = state.furniture.find(({ model }) => model === 'checkout-compact')!
  toShelf(state, till.id, 1, PAPER_BAGS, 50)
  // un gruppo che prende volentieri tutti e tre; di riso ne vuole due pezzi, e ce n'è uno
  const person = shopper(state, ['rice', 'penne', 'salt'], [4, 5]), { visit } = person, doings = new Set<string>()
  Object.assign(visit!, { group: 2_400, party: party(state) })
  Object.assign(visit!.list[0], { units: 2 })
  state.groups.push({ id: 2_400, wardrobe: 1, visits: 4, first: 1, last: 1, days: 1, spent: 0, departments: [], recent: [] })
  const first = visitOf(state, person)
  assert.deepEqual({ ...first, doing: null, list: null }, {
    doing: null, list: null,
    ...whoIs(state.seed, 2_400), profile: 'family', regular: false, companions: 2, travel: 'foot', visits: 5,
    satisfaction: null, patience: null, budget: 7_200, carrier: 'hand', found: 0, wanted: 3, thoughts: [],
  })
  assert.deepEqual(first.list.map(({ product, units, went, cost }) => [product, units, went, cost]), [['rice', 2, 'toTake', null], ['penne', 1, 'toTake', null], ['salt', 1, 'toTake', null]])
  const look = (): void => { if (pageOf(state, person)) doings.add(JSON.stringify(visitOf(state, person).doing)) }
  while (state.lines.every(({ people }) => people.length === 0)) { look(); pass(state, 0.1) }
  assert.deepEqual([...doings], [
    { is: 'seeking', product: 'rice' }, { is: 'seeking', product: 'penne' }, { is: 'seeking', product: 'salt' }, { is: 'toCheckout', full: false },
  ].map((one) => JSON.stringify(one)))
  const inLine = visitOf(state, person)
  assert.deepEqual([inLine.found, inLine.wanted, inLine.list.map(({ units, took, went, cost }) => [units, took, went, cost])], [2, 3, [[2, 1, 'taken', 300], [1, undefined, 'taken', 110], [1, undefined, 'missing', null]]])
  assert.equal(pageOf(state, person)!.total, 410)
  pass(state, 3.5)
  assert.deepEqual(visitOf(state, person).doing, { is: 'inLine', minutes: 3 }, 'minuti interi')
  must(state, { do: 'owner.work', work: { kind: 'serve', station: till.id } })
  while (person.visit!.leaving === false) { look(); pass(state, 0.1) }
  assert.ok(doings.has('{"is":"paying"}'))
  assert.deepEqual(visitOf(state, person).doing, { is: 'leaving', why: null }, 'ha pagato')
  while (state.people.includes(person)) pass(state, 0.1)
  assert.equal(pageOf(state, person), null)
  assert.ok(rice)
})

test('SC-65, CL-97, CL-98: chi esce senza comprare dice subito perché, con il suo «Portami lì»; chi è stato mandato via dalla chiusura no', () => {
  const why = (cause: 'missing' | 'price' | 'nothingSold', product: string, goTo: object): unknown => ({ is: 'leaving', why: { cause, product, goTo } })
  const leaves = (state: State, person: PersonState): unknown => { while (!person.visit!.leaving) pass(state, 0.1); return visitOf(state, person).doing }
  const join = (state: State, person: PersonState, group: number): PersonState => { Object.assign(person.visit!, { group, party: party(state) }); return person }
  // il ripiano vuoto; e una lista per cui in sala non c'è nemmeno un ripiano (CL-145)
  const empty = sala([4, 'rice', 0])
  assert.deepEqual(leaves(empty.state, join(empty.state, shopper(empty.state, ['rice'], [4, 5]), 5_800)), why('missing', 'rice', { furniture: empty.ids[0] }))
  const none = sala([4, 'rice', 5])
  assert.deepEqual(leaves(none.state, join(none.state, shopper(none.state, ['salt'], [4, 5]), 5_800)), why('nothingSold', 'salt', { page: { page: 'product', of: 'salt' } }))
  // troppo caro
  const dear = sala([4, 'rice', 5])
  must(dear.state, { do: 'price.set', product: 'rice', price: 600 })
  assert.deepEqual(leaves(dear.state, join(dear.state, shopper(dear.state, ['rice'], [4, 5]), 5_800)), why('price', 'rice', { page: { page: 'prices', of: 'rice' } }))
  // il negozio chiude mentre cerca ancora
  const state = openReady('neighbourhood'), before = new Set(state.people.filter(({ visit }) => visit?.leaving).map(({ id }) => id))
  const searching = state.people.filter(({ id, visit }) => visit?.party && !before.has(id) && visit.taken.length === 0 && visit.list.some(({ went }) => went === null))
  assert.ok(searching.length > 0)
  closeNow(state)
  advance(state, state.now + 1_000)
  for (const person of searching) if (state.people.includes(person)) assert.deepEqual(visitOf(state, person).doing, { is: 'leaving', why: null })
})

test('SC-65, CL-68: finché cerca un articolo è «da prendere»; chi lascia tutto, è mandato via o va alla cassa non ne ha più, e ciò che non gli stava in mano resta «non ci sta»', () => {
  const went = (state: State, person: PersonState): unknown => visitOf(state, person).list.map((one) => `${one.product} ${one.went}`)
  // senza l'essenziale lascia tutto, e il sale non lo cerca (CL-53)
  const { state } = sala([13, 'rice', 0], [4, 'salt', 9]), leaver = comesFor(state, [['rice', 1, 'essential'], ['salt', 1]], undefined, { leavesAll: true, takesSimilar: false })
  while (leaver.visit!.party!.entered === null) pass(state, 0.1)
  assert.deepEqual(went(state, leaver), ['rice toTake', 'salt toTake'])
  while (!leaver.visit!.leaving) pass(state, 0.1)
  assert.deepEqual(went(state, leaver), ['rice missing', 'salt notTaken'])
  // uno con le mani piene, in fila
  const full = sala([4, 'rice', 30], [13, 'salt', 9]), laden = comesFor(full.state, [['rice', 4], ['salt', 1]])
  while (full.state.lines.every(({ people }) => people.length === 0)) pass(full.state, 0.1)
  assert.deepEqual(went(full.state, laden), ['rice taken', 'salt noRoom'])
  // in tutto un quartiere, a ogni momento della visita; e quando si chiude, chi cercava ancora
  const shop = openReady('neighbourhood'), seen = new Set<string>()
  for (let minute = 0; minute < 240; minute++) {
    if (minute === 200) closeNow(shop)
    pass(shop, 1)
    for (const person of shop.people) if (person.visit?.party) {
      const { doing, list } = visitOf(shop, person), isOver = !['coming', 'seeking', 'browsing'].includes(doing.is)
      if (minute >= 200 && list.some(({ went: how }) => how === 'notTaken')) seen.add(person.id.toString())
      assert.ok(!list.some(({ went: how }) => how === (isOver ? 'toTake' : 'notTaken')), `${doing.is}: ${JSON.stringify(list)}`)
    }
  }
  assert.ok(seen.size > 0, 'la chiusura ha mandato via qualcuno a metà della lista')
})

test('SC-65, CL-12: chi non è ancora entrato «sta arrivando»; di un passante della fase 1 si legge solo l’inventario, e la vista non sa se è una donna', () => {
  const state = newShop(), outside = come(state, { group: 2_400, party: party(state, { entered: null }), list: [{ product: 'rice', units: 1, matters: 'normal', went: null }] }), passing = come(state, { group: 7 })
  outside.cell = cellNumber(at(14, 16))
  assert.deepEqual(visitOf(state, outside).doing, { is: 'coming' })
  assert.equal(visitOf(state, outside).visits, 1, 'la prima')
  const looks = snapshot(state).people.map(({ person }) => person), lookOf = ({ id }: PersonState) => looks.find((one) => one.id === id)!
  assert.deepEqual(pageOf(state, passing), { page: 'customer', at: state.now, id: passing.id, look: passing.look, person: lookOf(passing), goods: [], total: 0 })
  assert.deepEqual([lookOf(outside).woman, lookOf(outside).profile, lookOf(outside).companions], [whoIs(state.seed, 2_400).woman, 'family', 2])
  assert.deepEqual([state.people[0], passing].map((one) => ['woman' in lookOf(one), 'profile' in lookOf(one)]), [[false, false], [false, false]])
})

test('CL-02, AS-82: nel quartiere pronto il nome della scheda e la donna o l’uomo che si vede sono della stessa persona, per ognuno', () => {
  const state = openReady('neighbourhood'), { people } = snapshot(state), visitors = state.people.filter(({ visit }) => visit)
  assert.ok(visitors.length > 8)
  for (const person of visitors) {
    const { name, woman, profile } = visitOf(state, person), look = people.find(({ person: { id } }) => id === person.id)!.person
    assert.deepEqual([{ name, woman }, look.woman, look.profile], [whoIs(state.seed, person.visit!.group), woman, profile])
  }
  assert.ok(new Set(visitors.map((person) => visitOf(state, person).woman)).size === 2, 'ci sono donne e uomini')
})

test('SC-59, SC-65, AS-82: i ritratti sono le persone del negozio in 3D: sulla scheda del cliente, e sulla cassa la fila, dal primo', () => {
  const state = openReady('neighbourhood'), till = state.furniture.find(({ model }) => model === 'checkout-compact')!.id
  const cardOf = (): CheckoutPage => readPage(state, { page: 'furniture', of: till }) as CheckoutPage
  while (cardOf().waiting < 2) advance(state, state.now + 1_000)
  const shown = new Map(snapshot(state).people.map(({ person }) => [person.id, person])), { line, people } = cardOf()
  assert.deepEqual(people, state.lines.find(({ checkout }) => checkout === till)!.people.map(({ who }) => shown.get(who)))
  assert.deepEqual(line, people!.map(({ look }) => look))
  for (const person of state.people.filter(({ visit }) => visit)) assert.deepEqual(pageOf(state, person)!.person, shown.get(person.id))
})
