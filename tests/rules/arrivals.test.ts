// Chi arriva e quando: il seme decide chi verrebbe, il negozio aperto chi viene davvero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TREE_NODES } from '../../src/catalog'
import { advance, fingerprint, type State } from '../../src/rules'
import { isAtCheckout } from '../../src/rules/checkout/line'
import { comersOf } from '../../src/rules/customers/arrivals'
import { homeOf, lookOf, peopleOf } from '../../src/rules/customers/neighbourhood'
import { budgetOf, isWorthIt, listOf, wishesOf } from '../../src/rules/customers/wishes'
import { closeNow, openNow } from '../../src/rules/hours/opening'
import type { PersonState } from '../../src/rules/state'
import { openReady } from '../../src/ready'
import { SOLD_NOW } from './by-hand'
import { inLot, order, pass, sound } from './shop'
import { shopper } from './visits'

const HOUR = 60
const customersOf = ({ people }: State): readonly PersonState[] => people.filter(({ kind }) => kind === 'customer')
/** Il negozio di prova con 24 bottiglie di latte, portato a quest'ora del giorno 1. */
function fridgeAt(hour: number): State {
  const state = openReady('first-fridge')
  advance(state, hour * HOUR * 1_000)
  return state
}
/** I numeri di chi entra nei prossimi minuti, dal primo. */
function comers(state: State, minutes: number): readonly number[] {
  const seen = new Set(customersOf(state).map(({ id }) => id)), all: number[] = []
  for (let minute = 0; minute < minutes; minute++) {
    advance(state, state.now + 1_000)
    if (minute % 10 === 0) sound(state)
    for (const { id, visit } of customersOf(state)) if (!seen.has(id)) { seen.add(id); all.push(visit!.group) }
  }
  return all
}
/** Chi verrebbe fra due istanti, il primo giorno di apertura: chi vorrebbe, per cui vale la pena, e a cui serve qualcosa di ciò che si vende. */
const wanted = (state: State, from: number, to: number): readonly number[] => wishesOf(state.seed, 1, true)
  .filter(({ group, at }) => at >= from && at < to && isWorthIt(state.seed, { group, day: 1 }, 52))
  .filter(({ group }) => listOf(state.seed, { group, day: 1 }, state.visits.photo!, { isNew: true, knows: false }).length > 0)
  .map(({ group }) => group)

test('CL-13: a negozio aperto entra chi vorrebbe venire a quell’ora, e a negozio chiuso nessuno esce di casa', () => {
  const state = fridgeAt(9)
  assert.deepEqual(comers(state, 60), [])
  openNow(state)
  // passata la prima mezz'ora, quella di chi aveva trovato chiuso
  pass(state, 30)
  const from = state.now, came = comers(state, 90)
  assert.ok(came.length > 5, String(came.length))
  assert.deepEqual(came, wanted(state, from, state.now))
})

test('CL-51, CL-149: i prezzi si scoprono in negozio: meno caro o dieci volte più caro, da casa partono gli stessi', () => {
  const day = (milk: number): { readonly came: readonly number[]; readonly usual: readonly number[]; readonly state: State } => {
    const state = fridgeAt(9)
    assert.ok(order(state, { do: 'price.set', product: 'fresh-milk', price: milk }).ok)
    openNow(state)
    pass(state, 30)
    const from = state.now, came = comers(state, 240)
    return { state, came, usual: wanted(state, from, state.now) }
  }
  const [gift, dear] = [day(10), day(1_600)]
  assert.ok(gift.came.length > 5)
  assert.deepEqual([gift.came, dear.came], [gift.usual, gift.usual])
  // è davanti al ripiano che si accorgono del prezzo, e la causa si legge
  const blamed = ({ state }: { readonly state: State }): boolean => state.money.days[0].causes.some(({ cause, product }) => cause === 'price' && product === 'fresh-milk')
  assert.deepEqual([blamed(gift), blamed(dear)], [false, true])
})

test('CL-17: chi voleva venire nella mezz’ora prima dell’apertura arriva nella mezz’ora dopo, una volta sola', () => {
  const state = fridgeAt(10), opening = state.now
  openNow(state)
  const early = wanted(state, opening - 30_000, opening), first = comers(state, 30)
  assert.ok(early.length > 0)
  assert.deepEqual(first.filter((group) => early.includes(group)).toSorted((a, b) => a - b), early.toSorted((a, b) => a - b))
  // gli altri sono quelli di sempre, e chi voleva venire ancora prima non viene più
  assert.deepEqual(first.filter((group) => !early.includes(group)), wanted(state, opening, opening + 30_000))
})

test('CL-17: chi trova chiuso di nuovo resta a casa, e chi è già entrato non torna', () => {
  const state = fridgeAt(10)
  openNow(state)
  // chi viene in ritardo ha già il suo minuto: lo si legge da ciò che si salva
  const late = state.visits.late.map(({ group, at }) => ({ group, minute: (at - state.now) / 1_000 }))
  assert.ok(late.length > 2)
  const middle = late.map(({ minute }) => minute).toSorted((a, b) => a - b)[1] - 0.001
  pass(state, middle)
  closeNow(state)
  sound(state)
  pass(state, 20)
  openNow(state)
  const after = comers(state, 60)
  // chi doveva arrivare in quei venti minuti non viene più; chi aveva un minuto dopo sì, a quel minuto
  for (const { group, minute } of late) assert.equal(after.includes(group), minute > middle + 20 && wanted(state, 0, state.now).includes(group), `${group}, al minuto ${minute}`)
  assert.equal(new Set(after).size, after.length)
})

test('CL-14: stesso seme e stesse mosse, stessa giornata: in un colpo solo, o un decimo di secondo alla volta', () => {
  const [once, slowly] = [fridgeAt(9), fridgeAt(9)]
  for (const state of [once, slowly]) openNow(state)
  advance(once, 13 * HOUR * 1_000)
  while (slowly.now < once.now) advance(slowly, slowly.now + 100)
  assert.equal(fingerprint(slowly), fingerprint(once))
  assert.ok(customersOf(once).length > 5)
})

test('PA-68, PA-69, PA-70, CL-134: quando si chiude chi ha qualcosa va alla cassa, chi non ha niente esce subito, e in strada non parte più nessuno', () => {
  const state = fridgeAt(9)
  openNow(state)
  const empty = shopper(state, ['fresh-milk'], [4, 5]), full = shopper(state, ['fresh-milk'], [5, 3]), outside = shopper(state, ['fresh-milk'], [14, 16])
  Object.assign(full.visit!.list[0], { went: 'taken' })
  full.visit!.taken.push({ product: 'fresh-milk', units: 1, price: 160 })
  closeNow(state)
  sound(state)
  assert.deepEqual([empty.visit!.leaving, full.visit!.leaving, outside.visit!.leaving, isAtCheckout(state, full)], [true, false, true, true])
  // chi era ancora in strada non è fra chi è uscito senza niente per la chiusura
  assert.deepEqual([state.money.days[0].closing, state.money.days[0].causes, state.shop.state], [1, [], 'closing'])
  const many = state.people.length
  pass(state, 60)
  assert.ok(state.people.length < many)
  assert.ok(customersOf(state).every((one) => one === full), JSON.stringify(customersOf(state).map(({ cell }) => inLot(cell))))
})

test('PA-68: chi si presenta nell’istante in cui si chiude torna subito a casa, e non resta lì', () => {
  const state = fridgeAt(9)
  openNow(state)
  // è appena comparso sulla strada, e non ha ancora fatto un passo: può succedere quando si chiude da soli, a un'ora precisa
  shopper(state, ['fresh-milk'], [14, 18])
  closeNow(state)
  sound(state)
  assert.deepEqual([state.shop.state, state.money.days[0].closing], ['closed', 0])
  pass(state, 0.1)
  assert.deepEqual(customersOf(state), [])
})

test('CL-13: chi a mezzanotte è ancora nel lotto il giorno dopo non si sorteggia', () => {
  const state = fridgeAt(23)
  openNow(state)
  pass(state, 59)
  const late = shopper(state, ['fresh-milk'], [4, 5]), passing = shopper(state, ['fresh-milk'], [5, 3])
  // il primo è un gruppo del quartiere, l'altro un passante di una partita della fase 1: il suo numero non è di nessuno
  const { group } = comersOf(state, 2)[0]
  Object.assign(late.visit!, { group, party: { people: 1, travel: 'foot', budget: 2_000, carrier: 'hand', errand: null, came: state.now, entered: state.now, paid: null, joined: null, out: null } })
  pass(state, 2)
  assert.ok(state.visits.inside.includes(group) && customersOf(state).includes(passing))
  assert.deepEqual(state.visits.inside, customersOf(state).filter(({ visit }) => visit!.day === 1 && visit!.party).map(({ visit }) => visit!.group))
  // e infatti quel giorno non arriva
  advance(state, comersOf(state, 2)[0].at)
  assert.equal(customersOf(state).filter(({ visit }) => visit!.group === group).length, 1)
})

test('CL-02, AS-82, CL-05: chi arriva è un gruppo del quartiere, con il suo aspetto, in quanti sono, il mezzo e i soldi; da due partite uguali escono gli stessi', () => {
  const [state, again] = [fridgeAt(9), fridgeAt(9)]
  for (const one of [state, again]) { openNow(one); pass(one, 120) }
  const some = customersOf(state)
  assert.ok(some.length > 5)
  assert.deepEqual(some, customersOf(again))
  for (const { look, visit } of some) {
    const { group, day, party, list } = visit!
    assert.equal(look, lookOf(state.seed, group))
    assert.ok(party)
    assert.deepEqual([party.people, party.travel, party.carrier, party.budget], [peopleOf(state.seed, { group, day }), 'foot', 'hand', budgetOf(state.seed, { group, day }, list)])
    assert.ok(party.came <= state.now && party.came >= state.now - 2 * HOUR * 1_000)
    assert.ok(list.length > 0 && list[0].matters === 'essential')
  }
  assert.ok(new Set(some.map(({ visit }) => homeOf(visit!.group).profile)).size >= 4, 'profili diversi')
  assert.ok(some.some(({ visit }) => visit!.party!.people > 1), 'qualcuno è in compagnia')
})

test('CL-02, CL-17: un gruppo nel lotto c’è una volta sola: se tornerebbe prima di essere uscito resta a casa', () => {
  const state = fridgeAt(9)
  openNow(state)
  pass(state, 31)
  const next = state.visits.wake!, { group } = comersOf(state, 1).find(({ at }) => at === next)!
  const already = shopper(state, ['fresh-milk'], [4, 5])
  Object.assign(already.visit!, { group, party: { people: 1, travel: 'foot', budget: 2_000, carrier: 'hand', errand: null, came: state.now, entered: state.now, paid: null, joined: null, out: null } })
  while (state.now <= next) pass(state, 1)
  assert.equal(customersOf(state).filter(({ visit }) => visit!.group === group).length, 1)
})

test('CL-40, CL-146: i giorni di apertura si contano a mezzanotte, e solo quelli in cui il negozio ha aperto', () => {
  const state = fridgeAt(23)
  assert.equal(state.visits.openDays, 0)
  pass(state, 62)
  assert.equal(state.visits.openDays, 0, 'il primo giorno è rimasto chiuso')
  openNow(state)
  pass(state, 5)
  closeNow(state)
  assert.equal(state.visits.openDays, 0, 'oggi non è finito')
  advance(state, 2 * 24 * HOUR * 1_000)
  sound(state)
  assert.equal(state.visits.openDays, 1)
  // all'ottavo giorno di apertura i Vicini in più non ci sono: quel giorno vengono gli stessi di sempre
  const day = 3, usual = wishesOf(state.seed, day, false).filter(({ group }) => isWorthIt(state.seed, { group, day }, 52)), many = comersOf(state, day).length
  state.visits.openDays = 7
  assert.deepEqual(comersOf(state, day), usual)
  assert.ok(many > usual.length)
})

test('SV-21, CL-39: con ogni famiglia dell’albero aperta i clienti chiedono solo ciò che si può ordinare: niente frutta, surgelati o pesce, finché non ci sono', () => {
  const state = openReady('first-fridge')
  state.growth.families.splice(0, Infinity, ...TREE_NODES.map(({ id }) => ({ node: id, since: 1 })), { node: 'start', since: 1 })
  openNow(state)
  const { asked } = state.visits.photo!
  assert.deepEqual([...asked].sort(), SOLD_NOW.map(({ id }) => id).sort())
  for (const product of ['apples', 'frozen-pizza', 'salmon', 'steak']) {
    assert.ok(!asked.includes(product), product)
    assert.deepEqual(order(state, { do: 'goods.order', lines: [{ product, crates: 1 }], cost: 1_000 }), { ok: false, why: { code: 'impossible' } }, product)
  }
})

test('CL-38: senza una famiglia aperta nessuno chiede niente, e non entra nessuno', () => {
  const state = openReady('first-fridge')
  state.growth.families.splice(0)
  openNow(state)
  assert.deepEqual(state.visits.photo, { asked: [], shown: [] })
  assert.deepEqual(comers(state, 240), [])
  assert.ok(order(state, { do: 'shop.close' }).ok)
})
