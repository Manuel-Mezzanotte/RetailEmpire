// Che cosa fa un cliente quando qualcosa non va, o quando qualcosa lo tenta (CL-50…57, CL-63, CL-69, CL-97, CL-145, CL-147, CL-149). Le liste
// sono scritte a mano, a negozio chiuso: così non entra nessun altro. I conti sono quelli del capitolo 4.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getProduct } from '../../src/catalog'
import { advance, readPage, type State } from '../../src/rules'
import { characterOf } from '../../src/rules/customers/neighbourhood'
import { goHome } from '../../src/rules/customers/visit'
import { verdictOf } from '../../src/rules/customers/wants'
import type { PersonState } from '../../src/rules/state'
import type { CatalogId, Cents, Id } from '../../src/shared/basics'
import type { AccountPage } from '../../src/shared/pages/account'
import type { CustomerPage, Visit } from '../../src/shared/pages/customer'
import { work } from './errands'
import { S, put } from './placing'
import { inLot, must, pass, sound } from './shop'
import { toShelf } from './stock'
import { comesFor, sala } from './visits'

type Shelf = readonly [col: number, product: CatalogId, units: number]
/** Una sala con questi ripiani, uno per scaffale, e la cassa servita. */
function shop(...shelves: readonly Shelf[]): { readonly state: State; readonly ids: readonly Id[] } {
  const made = sala(...shelves), till = made.state.furniture.find(({ model }) => model === 'checkout-compact')!.id
  toShelf(made.state, till, 1, 'paper-bags', 20)
  must(made.state, work({ kind: 'serve', station: till }))
  return made
}
const price = (state: State, product: CatalogId, cents: Cents): void => { if (cents !== getProduct(product).price) must(state, { do: 'price.set', product, price: cents }) }
const isHere = (state: State, { id }: PersonState): boolean => state.people.some((one) => one.id === id)
/** Fino a quando ha finito la spesa: ha pagato, o esce senza niente. */
function shopped(state: State, person: PersonState): PersonState {
  while (!person.visit!.leaving) advance(state, state.now + 100)
  sound(state)
  return person
}
const wentOf = ({ visit }: PersonState): readonly string[] => visit!.list.map(({ product, went }) => `${product} ${went}`)
const tookIn = ({ visit }: PersonState): readonly string[] => visit!.taken.map(({ product, units }) => `${units} ${product}`)
const pageOf = (state: State, { id }: PersonState): Visit => (readPage(state, { page: 'customer', of: id }) as CustomerPage).visit!
const whyOf = (state: State, person: PersonState): unknown => { const { doing } = pageOf(state, person); return doing.is === 'leaving' ? doing.why && [doing.why.cause, doing.why.product] : doing.is }
const causesOf = (state: State): readonly unknown[] => (readPage(state, { page: 'account' }) as AccountPage).causes.map((one) => [one.cause, one.cause === 'missing' ? one.product : one.moment?.product, one.customers, one.lost])

test('CL-50: i soldi per gli essenziali che mancano restano da parte: con un centesimo in meno, i biscotti costano troppo', () => {
  // i biscotti sono più vicini; il riso, l'essenziale, viene dopo
  const day = (budget: Cents): PersonState => {
    const { state } = shop([10, 'cookies', 9], [2, 'rice', 9])
    return shopped(state, comesFor(state, [['cookies', 1], ['rice', 2, 'essential']], budget, { takesSimilar: false }))
  }
  const all = getProduct('cookies').price + 2 * getProduct('rice').price
  assert.deepEqual([tookIn(day(all)), wentOf(day(all))], [['1 cookies', '2 rice'], ['cookies taken', 'rice taken']])
  assert.deepEqual([tookIn(day(all - 1)), wentOf(day(all - 1))], [['2 rice'], ['cookies price', 'rice taken']])
})

test('CL-52, CL-69: al posto degli spaghetti finiti, chi è disposto prende altrettante penne; una volta sola, e se non ci stanno quelle che ci stanno', () => {
  const day = (takesSimilar: boolean, more: number): { readonly state: State; readonly person: PersonState } => {
    const { state } = shop([10, 'spaghetti', 0], [7, 'penne', 9], [3, 'rice', 9]), list = [['spaghetti', 2], ['rice', more]] as const
    return { state, person: shopped(state, comesFor(state, list, 100_000, { takesSimilar, leavesAll: false })) }
  }
  const { state, person } = day(true, 1), page = pageOf(state, person)
  assert.deepEqual([wentOf(person), tookIn(person)], [['spaghetti similar', 'rice taken'], ['2 penne', '1 rice']])
  // sulla scheda c'è quello che ha preso, ed è trovato
  assert.deepEqual([page.found, page.wanted, page.list.map(({ product, went, cost }) => [product, went, cost])], [2, 2, [['penne', 'similar', 220], ['rice', 'taken', 300]]])
  assert.deepEqual([person.visit!.swaps, person.visit!.lacked], [[{ product: 'spaghetti', instead: 'penne' }], []], 'non è un articolo perso')
  // in mano ne stanno quattro, e tre sono per il riso
  assert.deepEqual(tookIn(day(true, 3).person), ['1 penne', '3 rice'])
  // chi non è disposto ne fa a meno, e così chi non ha posto
  for (const { person: one } of [day(false, 1), day(true, 4)]) assert.deepEqual([wentOf(one)[0], one.visit!.swaps], ['spaghetti missing', []])
})

test('CL-52: del simile accetta la stessa percentuale del consigliato; se costa di più non ne cerca un altro', () => {
  const day = (penne: Cents): PersonState => {
    const { state } = shop([10, 'spaghetti', 0], [7, 'penne', 9], [3, 'rice', 9])
    price(state, 'penne', penne)
    return shopped(state, comesFor(state, [['spaghetti', 1], ['rice', 1]], 100_000, { takesSimilar: true, leavesAll: false }))
  }
  // fino a quanto arriva quel cliente, al centesimo
  let most = 110
  for (let step = 128; step >= 1; step /= 2) if (tookIn(day(most + step)).includes('1 penne')) most += step
  const { state } = shop([10, 'spaghetti', 9], [3, 'rice', 9]), same = comesFor(state, [['spaghetti', 1], ['rice', 1]], 100_000, { takesSimilar: true, leavesAll: false })
  // la stessa parte degli spaghetti, che costano 1,40 € e non 1,10
  const spaghetti = Math.floor((most * 140) / 110), over = Math.ceil(((most + 1) * 140) / 110)
  price(state, 'spaghetti', spaghetti)
  assert.ok(tookIn(shopped(state, same)).includes('1 spaghetti'), `${spaghetti} centesimi`)
  const dear = shop([10, 'spaghetti', 9], [3, 'rice', 9]), again = comesFor(dear.state, [['spaghetti', 1], ['rice', 1]], 100_000, { takesSimilar: true, leavesAll: false })
  price(dear.state, 'spaghetti', over)
  assert.ok(!tookIn(shopped(dear.state, again)).includes('1 spaghetti'), `${over} centesimi`)
  const refuses = day(most + 1)
  assert.deepEqual([wentOf(refuses), refuses.visit!.lacked.map(({ product }) => product)], [['spaghetti missing', 'rice taken'], ['spaghetti']], 'a mancare sono gli spaghetti, una volta sola')
})

test('CL-53, CL-97: senza un essenziale, e senza un simile, chi non transige lascia subito tutto; gli altri vanno avanti', () => {
  const day = (leavesAll: boolean, ...more: readonly Shelf[]): { readonly state: State; readonly person: PersonState } => {
    const { state } = shop([10, 'spaghetti', 0], [3, 'rice', 9], [2, 'salt', 0], ...more)
    return { state, person: shopped(state, comesFor(state, [['salt', 1], ['rice', 1], ['spaghetti', 1, 'essential']], 100_000, { leavesAll, takesSimilar: true })) }
  }
  const firm = day(true)
  assert.deepEqual([wentOf(firm.person), firm.person.goods], [['salt null', 'rice null', 'spaghetti missing'], []], 'il resto non l’ha nemmeno cercato')
  // la causa è quella, e la vendita persa è tutta la lista: 0,90 + 3,00 + 1,40 €
  assert.deepEqual([whyOf(firm.state, firm.person), causesOf(firm.state)], [['missing', 'spaghetti'], [['missing', 'spaghetti', 1, 530]]])
  assert.deepEqual([tookIn(day(false).person), wentOf(day(false).person)], [['1 rice'], ['salt missing', 'rice taken', 'spaghetti missing']])
  // con le penne non gli manca più niente di essenziale
  assert.deepEqual(wentOf(day(true, [7, 'penne', 9]).person), ['salt missing', 'rice taken', 'spaghetti similar'])
})

test('CL-54, CL-55, CL-63: ciò che manca si conta a parte, con i pezzi, il prezzo, il ripiano e l’ora; con almeno un pezzo l’articolo è trovato', () => {
  const { state, ids } = shop([10, 'salt', 0], [6, 'rice', 1]), came = state.now, person = shopped(state, comesFor(state, [['salt', 1, 'optional'], ['rice', 2], ['flour', 1]], 100_000, { takesSimilar: false }))
  assert.deepEqual([wentOf(person), tookIn(person)], [['salt missing', 'rice taken', 'flour missing'], ['1 rice']])
  assert.deepEqual(person.visit!.lacked.map(({ product, units, price: cents, shelf }) => [product, units, cents, shelf && [shelf.furniture.id, shelf.shelf]]), [['salt', 1, 90, [ids[0], 1]], ['rice', 1, 300, [ids[1], 1]], ['flour', 1, 130, null]])
  assert.ok(person.visit!.lacked.every(({ at }) => at > came && at < state.now))
  // ha pagato il resto: non è una rinuncia
  assert.deepEqual([causesOf(state), pageOf(state, person).found], [[], 1])
})

test('CL-149: chi non l’avrebbe preso nemmeno al prezzo consigliato ne fa a meno: niente simile, non lascia tutto, e non è un articolo perso', () => {
  const { state } = shop([10, 'spaghetti', 9], [7, 'penne', 9], [3, 'rice', 9]), person = comesFor(state, [['rice', 1]], 100_000, { leavesAll: true, takesSimilar: true })
  Object.assign(person.visit!, { list: [{ product: 'spaghetti', units: 1, matters: 'essential', went: null }, ...person.visit!.list] })
  // un altro gruppo fatto così, per cui gli spaghetti oggi sono cari anche al prezzo consigliato
  const isRight = (group: number): boolean => {
    const { leavesAll, takesSimilar } = characterOf(state.seed, group), visit = { ...person.visit!, group }
    const says = (product: CatalogId, matters: 'essential' | 'normal'): string => verdictOf(state, visit, { product, units: 1, matters, like: product }, getProduct(product).price)
    return leavesAll && takesSimilar && says('spaghetti', 'essential') === 'without' && says('rice', 'normal') === 'takes'
  }
  let group = 0
  while (!isRight(group)) group++
  Object.assign(person.visit!, { group })
  shopped(state, person)
  assert.deepEqual([wentOf(person), tookIn(person), person.visit!.swaps, person.visit!.lacked], [['spaghetti without', 'rice taken'], ['1 rice'], [], []])
})

test('CL-56, CL-57, CL-E3: d’impulso prende un prodotto solo, se ci passa a due caselle; accanto alla fila compra anche chi di solito non lo fa', () => {
  const day = (buysOnImpulse: boolean | 'byTheLine', ...more: readonly Shelf[]): PersonState => {
    const { state } = shop([6, 'rice', 9], ...more)
    return shopped(state, comesFor(state, [['rice', 1]], 100_000, { buysOnImpulse }))
  }
  // accanto al riso, e a quattro caselle
  assert.deepEqual([tookIn(day(true, [7, 'chewing-gum', 9])).toSorted(), tookIn(day(true, [2, 'chewing-gum', 9])), tookIn(day(false, [7, 'chewing-gum', 9]))], [['1 chewing-gum', '1 rice'], ['1 rice'], ['1 rice']])
  // ce n'è anche dell'altro che lo tenterebbe: uno a visita
  assert.equal(day(true, [5, 'chocolate', 9], [7, 'chewing-gum', 9], [8, 'candy', 9]).visit!.taken.length, 2)
  // uno che lo fa solo vicino a una fila: lontano no, accanto alla cassa sì
  assert.deepEqual(tookIn(day('byTheLine', [7, 'chewing-gum', 9])), ['1 rice'])
  const { state: near } = shop([6, 'rice', 9]), stand = put(near, ['gondola-small', 10, 7, S])
  toShelf(near, stand, 1, 'chewing-gum', 9)
  assert.deepEqual(tookIn(shopped(near, comesFor(near, [['rice', 1]], 100_000, { buysOnImpulse: 'byTheLine' }))).toSorted(), ['1 chewing-gum', '1 rice'])

  const { state } = shop([4, 'rice', 9], [5, 'chewing-gum', 9]), person = shopped(state, comesFor(state, [['rice', 1]], 100_000, { buysOnImpulse: true })), page = pageOf(state, person)
  assert.deepEqual([page.found, page.wanted, page.list.map(({ product, went, cost, extra }) => [product, went, cost, extra])], [1, 1, [['rice', 'taken', 300, undefined], ['chewing-gum', 'taken', 100, true]]])
})

test('CL-56, CL-69: l’acquisto d’impulso deve starci in mano, nel budget, e a un prezzo che va bene', () => {
  const day = (units: number, budget: Cents, gum: Cents = 100): readonly string[] => {
    const { state } = shop([4, 'rice', 9], [5, 'chewing-gum', 9]), person = comesFor(state, [['rice', units, 'essential']], budget, { buysOnImpulse: true })
    price(state, 'chewing-gum', gum)
    while (!person.visit!.leaving) advance(state, state.now + 100)
    return tookIn(person).toSorted()
  }
  assert.deepEqual(day(3, 100_000), ['1 chewing-gum', '3 rice'])
  assert.deepEqual(day(4, 100_000), ['4 rice'], 'in mano ne stanno quattro')
  assert.deepEqual([day(3, 1_000), day(3, 999)], [['1 chewing-gum', '3 rice'], ['3 rice']], 'riso 9,00 € e gomme 1,00 €')
  assert.deepEqual(day(3, 100_000, 300), ['3 rice'], 'tre volte il consigliato')
})

test('CL-145, CL-147, CL-97, CL-99: chi non trova niente di ciò che cerca guarda tre ripiani, un minuto l’uno, ed esce con la sua causa; e un avviso lo dice', () => {
  const { state } = shop([10, 'rice', 9], [8, 'salt', 9], [6, 'sugar', 0], [3, 'flour', 9]), person = comesFor(state, [['fresh-milk', 2, 'essential'], ['butter', 1]], 100_000, { takesSimilar: true, leavesAll: false })
  const looked: unknown[] = []
  let was: unknown = null, isBrowsing = false
  while (!person.visit!.leaving) {
    pass(state, 0.1)
    isBrowsing ||= pageOf(state, person).doing.is === 'browsing'
    const { gesture } = person
    if (gesture !== was && gesture?.kind === 'browse') looked.push([inLot(person.cell), person.wake! - person.since])
    was = gesture
  }
  assert.deepEqual([looked, isBrowsing], [[[[10, 3], 1_000], [[8, 3], 1_000], [[6, 3], 1_000]], true])
  assert.deepEqual([wentOf(person), whyOf(state, person)], [['fresh-milk missing', 'butter missing'], ['nothingSold', 'fresh-milk']])
  assert.deepEqual(person.visit!.browse!.sold.toSorted(), ['flour', 'rice', 'salt', 'sugar'], 'ciò che si vendeva')
  // un avviso solo, con quanti sono e ciò che cercavano di più; a pari merito, il primo nel catalogo
  const said = (): readonly unknown[] => state.notices.filter(({ code }) => code === 'customers.foundNothing').map(({ data }) => data)
  assert.deepEqual(said(), [{ customers: 1, product: 'butter' }])
  shopped(state, comesFor(state, [['fresh-milk', 1]]))
  assert.deepEqual(said(), [{ customers: 2, product: 'fresh-milk' }])
})

test('CL-147, CL-52: se fra ciò che vendi c’è un prodotto simile, finito il giro può prendere quello', () => {
  const { state } = shop([10, 'rice', 9], [8, 'penne', 9], [3, 'flour', 9]), person = shopped(state, comesFor(state, [['spaghetti', 1, 'essential']], 100_000, { takesSimilar: true }))
  assert.deepEqual([wentOf(person), tookIn(person), whyOf(state, person), state.notices.filter(({ code }) => code === 'customers.foundNothing')], [['spaghetti similar'], ['1 penne'], null, []])
  assert.ok(isHere(state, person))
})

test('CL-145, CL-147: un giro cominciato prima di mezzanotte e finito dopo si conta nel giorno nuovo, quando si è arreso', () => {
  const { state } = shop([10, 'rice', 9], [8, 'salt', 9], [6, 'sugar', 0]), midnight = 1_440_000
  advance(state, midnight - 5_000)
  const person = comesFor(state, [['butter', 1]], 100_000, { takesSimilar: false })
  while (person.visit!.browse === null) pass(state, 0.1)
  assert.ok(state.now < midnight)
  shopped(state, person)
  assert.ok(state.now > midnight)
  const said = (): readonly unknown[] => state.notices.filter(({ code }) => code === 'customers.foundNothing').map(({ data }) => data)
  assert.deepEqual(said(), [{ customers: 1, product: 'butter' }])
  // un altro lo mandano via perché si chiude: non si è arreso
  const other = comesFor(state, [['butter', 1]], 100_000, { takesSimilar: false })
  while (other.gesture?.kind !== 'browse') pass(state, 0.1)
  goHome(state, other)
  assert.deepEqual(said(), [{ customers: 1, product: 'butter' }])
  shopped(state, comesFor(state, [['butter', 1]], 100_000, { takesSimilar: false }))
  assert.deepEqual(said(), [{ customers: 2, product: 'butter' }])
})

test('CL-56, CL-147: chi non trova niente di ciò che cercava, e intanto prende una cosa d’impulso, finisce il giro e paga quella', () => {
  const { state } = shop([10, 'chewing-gum', 9], [8, 'chocolate', 9], [6, 'snack-bars', 9]), person = shopped(state, comesFor(state, [['fresh-milk', 1], ['butter', 1]], 100_000, { takesSimilar: false, leavesAll: false, buysOnImpulse: true }))
  assert.deepEqual([person.visit!.taken.map(({ product }) => product), wentOf(person), person.visit!.browse!.seen.length], [[person.visit!.impulse], ['fresh-milk missing', 'butter missing'], 3])
  assert.ok(person.visit!.impulse !== null)
  assert.deepEqual([person.visit!.thoughts.map(({ thought }) => thought.is), whyOf(state, person), causesOf(state)], [['nothingSold'], null, []], 'non è una rinuncia')
  assert.deepEqual(state.notices.filter(({ code }) => code === 'customers.foundNothing'), [])
})

test('CL-138, CL-147: lo scaffale che sta guardando si vende: ne guarda un altro, e alla fine si arrende', () => {
  const { state, ids } = shop([10, 'rice', 0], [8, 'salt', 0], [3, 'flour', 0]), person = comesFor(state, [['butter', 1]])
  put(state, ['wall-shelf-small', 5, 2, S])
  while (person.gesture?.kind !== 'browse') pass(state, 0.1)
  must(state, { do: 'furniture.sell', furniture: ids[0], value: 0 })
  shopped(state, person)
  assert.deepEqual([person.visit!.browse!.seen.length, person.visit!.browse!.seen.some(({ furniture }) => furniture === ids[0]), whyOf(state, person)], [2, false, ['nothingSold', 'butter']])
})
