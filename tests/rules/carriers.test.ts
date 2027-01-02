// Cestini e carrelli (CL-65…70): chi li prende, dove, quanto ci sta, e come tornano. Le liste sono scritte a mano, a negozio chiuso: così non
// entra nessun altro. La lista di Marco e i conti sono quelli di CL-E4.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRODUCTS } from '../../src/catalog'
import { readPage, type State } from '../../src/rules'
import type { PersonState } from '../../src/rules/state'
import type { Id } from '../../src/shared/basics'
import type { CustomerPage } from '../../src/shared/pages/customer'
import type { Holding } from '../../src/shared/frame'
import { work } from './errands'
import { E, N, S, put, shopWith, why, type Piece } from './placing'
import { inLot, must, pass } from './shop'
import { toShelf } from './stock'
import { Viewer } from './viewer'
import { comesFor, type Wanted } from './visits'

/** La fila di carrelli sta fuori, a sinistra dell'ingresso; il portacestini appena dentro. */
const CARTS: Piece = ['cart-row', 5, 12, S], BASKETS: Piece = ['basket-stand-small', 9, 11, N]
/** I suoi pomodori qui sono pelati, perché i freschi vogliono un altro arredo. */
const MARCO: readonly Wanted[] = [['fresh-milk', 2, 'essential'], ['spaghetti', 3, 'essential'], ['peeled-tomatoes', 1], ['cookies', 1, 'optional'], ['chocolate', 1, 'optional']]
/** Quindici pezzi: cinque essenziali, dieci no. */
const FIFTEEN: readonly Wanted[] = [['rice', 4], ['spaghetti', 3, 'essential'], ['penne', 4], ['fresh-milk', 2, 'essential'], ['salt', 2]]

interface Shop { readonly state: State; readonly till: Id }
/** Una sala che ha tutto ciò che c'è nelle due liste, la cassa servita, e questi arredi in più. */
function shop(...more: readonly Piece[]): Shop {
  const state = shopWith(['checkout-compact', 9, 7, E], ['fridge-double-door', 6, 2, S], ...more), [till, fridge] = state.furniture.slice(-2 - more.length).map(({ id }) => id)
  toShelf(state, till, 1, 'paper-bags', 20)
  toShelf(state, fridge, 1, 'fresh-milk', 8)
  for (const [i, product] of ['spaghetti', 'penne', 'rice', 'salt', 'peeled-tomatoes', 'cookies', 'chocolate'].entries()) {
    toShelf(state, put(state, ['wall-shelf-small', i < 4 ? 2 + i : 4 + i, 2, S]), 1, product, 10)
  }
  must(state, work({ kind: 'serve', station: till }))
  return { state, till }
}
const isHere = (state: State, { id }: PersonState): boolean => state.people.some((one) => one.id === id)
const carrierOf = ({ visit }: PersonState): unknown => visit!.party!.carrier
const wentOf = ({ visit }: PersonState): readonly string[] => visit!.list.map(({ product, went }) => `${product} ${went}`)
const tookIn = ({ visit }: PersonState): readonly (readonly [string, number])[] => visit!.taken.map(({ product, units }) => [product, units])
/** Porta avanti il negozio finché non è uscito, e dice che cosa gli si è visto in mano, una volta per ogni cambio. */
function follow(state: State, person: PersonState): readonly Holding[] {
  const viewer = new Viewer(state), seen: Holding[] = []
  while (isHere(state, person)) {
    pass(state, 0.1)
    for (const change of viewer.next().changes) if (change.is === 'hands' && change.holds && change.holds.what !== 'crate') seen.push(change.holds)
  }
  return seen
}

test('CL-65, CL-66, CL-67, CL-68, CL-E4: a mano quattro pezzi, cestino fino a dodici, poi il carrello; se manca uno va bene l’altro', () => {
  const both = [CARTS, BASKETS]
  const rows: readonly (readonly [what: string, list: readonly Wanted[], lent: readonly Piece[], carrier: string | null])[] = [
    ['un latte', [['fresh-milk', 1]], both, null],
    ['pasta e biscotti', [['spaghetti', 1], ['cookies', 1]], both, null],
    ['quattro pezzi, ci stanno ancora in mano', [['spaghetti', 3], ['cookies', 1]], both, null],
    ['cinque pezzi', [['spaghetti', 4], ['cookies', 1]], both, 'basket'],
    ['Marco', MARCO, both, 'basket'],
    ['Marco, solo i carrelli', MARCO, [CARTS], 'cart'],
    ['Marco, senza niente', MARCO, [], null],
    ['dodici pezzi', [['spaghetti', 6], ['rice', 6]], both, 'basket'],
    ['tredici pezzi', [['spaghetti', 6], ['rice', 7]], both, 'cart'],
    ['quindici pezzi', FIFTEEN, both, 'cart'],
    ['quindici pezzi, solo i cestini', FIFTEEN, [BASKETS], 'basket'],
  ]
  for (const [what, list, lent, carrier] of rows) assert.equal(comesFor(shop(...lent).state, list).visit!.party!.errand, carrier, what)
})

// la parola del catalogo che cambia qualcosa è una sola, «ingombrante», e arriva con chi li compra (CL-71)
test('CA-23: mani e cestini si contano a pezzi, anche quando il catalogo dice che uno solo vuole un cestino o un carrello', () => {
  for (const carried of ['basket', 'cart'] as const) {
    const { id } = PRODUCTS.find((one) => one.carried === carried)!
    for (const [units, carrier] of [[4, null], [5, 'basket'], [12, 'basket'], [13, 'cart']] as const) assert.equal(comesFor(shop(CARTS, BASKETS).state, [[id, units]]).visit!.party!.errand, carrier, `${id} × ${units}`)
  }
})

test('CL-61, CL-65, CL-70: il cestino si prende appena dentro, in un minuto; dopo aver pagato resta solo la busta, e nessuno lo riporta', () => {
  const { state } = shop(CARTS, BASKETS), marco = comesFor(state, MARCO)
  while (marco.gesture === null) pass(state, 0.1)
  // davanti al portacestini, e non ha ancora niente in mano
  assert.deepEqual([marco.gesture.kind, inLot(marco.cell), marco.wake! - marco.since, carrierOf(marco)], ['borrow', [9, 10], 1_000, 'hand'])
  const seen = follow(state, marco)
  assert.deepEqual(tookIn(marco).toSorted(), [['chocolate', 1], ['cookies', 1], ['fresh-milk', 2], ['peeled-tomatoes', 1], ['spaghetti', 3]])
  // è vuoto, si riempie fino a otto pezzi su dodici, e all'uscita è una busta
  assert.deepEqual([seen[0], seen.at(-1)!.what, seen.at(-1)!.products!.length], [{ what: 'basket', products: [], fill: 0 }, 'bag', 8])
  assert.deepEqual([...new Set(seen.map(({ what }) => what))], ['basket', 'bag'])
  assert.equal(carrierOf(marco), 'basket', 'la scheda dice ancora con che cosa ha fatto la spesa')
})

test('CL-61, CL-65, CL-70: il carrello si prende fuori, prima di entrare, e dopo aver pagato lo riporta, ancora con la spesa, prima di andarsene', () => {
  const { state } = shop(CARTS, BASKETS), person = comesFor(state, FIFTEEN), lent: unknown[] = []
  let was: unknown = null
  while (isHere(state, person)) {
    const { gesture } = person
    if (gesture !== was && (gesture?.kind === 'borrow' || gesture?.kind === 'giveBack')) lent.push([gesture.kind, inLot(person.cell)[1], person.visit!.party!.entered !== null, person.visit!.party!.paid !== null, person.wake! - person.since])
    was = gesture
    pass(state, 0.1)
  }
  assert.deepEqual(lent, [['borrow', 13, false, false, 1_000], ['giveBack', 13, true, true, 1_000]])

  const again = shop(CARTS, BASKETS), seen = follow(again.state, comesFor(again.state, FIFTEEN))
  assert.deepEqual(seen[0], { what: 'cart', products: [], fill: 0 })
  // pagato, la spesa è ancora nel carrello; riportato quello, è nella busta
  const paid = seen.findIndex((held) => held.what === 'cart' && held.paid)
  assert.deepEqual(seen.slice(paid).map(({ what, products }) => [what, products!.length]), [['cart', 12], ['bag', 12]])
})

test('CL-67, CL-68, CL-E4: nel cestino prima gli essenziali, poi gli altri; senza niente quattro pezzi in mano. Il resto non lo cerca, e non gli è mancato', () => {
  const basket = shop(BASKETS), person = comesFor(basket.state, FIFTEEN)
  follow(basket.state, person)
  // 5 essenziali e 7 degli altri, nell'ordine della lista: il riso intero, e tre dei quattro pacchi di penne. Il sale non lo cerca
  assert.deepEqual(tookIn(person).toSorted(), [['fresh-milk', 2], ['penne', 3], ['rice', 4], ['spaghetti', 3]])
  assert.equal(wentOf(person).at(-1), 'salt noRoom')

  const { state } = shop(), marco = comesFor(state, MARCO), before = state.money.balance
  while (!marco.visit!.leaving) pass(state, 0.1)
  const { visit } = readPage(state, { page: 'customer', of: marco.id }) as CustomerPage
  assert.deepEqual(tookIn(marco).toSorted(), [['fresh-milk', 2], ['spaghetti', 2]])
  assert.deepEqual([state.money.balance - before, visit!.found, visit!.wanted], [600, 2, 5], '3,20 + 2,80, e «Trovati 2 su 5»')
  assert.deepEqual(visit!.list.map(({ went }) => went), ['taken', 'taken', 'noRoom', 'noRoom', 'noRoom'])
  // non è una vendita persa, e non c'è nessun avviso
  assert.deepEqual([state.money.days[0].causes, state.notices.filter(({ code }) => code.startsWith('customers.'))], [[], []])
})

test('CL-65, CL-138: il portacestini venduto mentre ci va: prende il carrello o, se non c’è, quattro pezzi in mano', () => {
  for (const [lent, carrier, pieces] of [[[BASKETS], 'hand', 4], [[BASKETS, CARTS], 'cart', 8]] as const) {
    const { state } = shop(...lent), marco = comesFor(state, MARCO)
    while (marco.gesture === null) pass(state, 0.1)
    must(state, { do: 'furniture.sell', furniture: state.furniture.find(({ model }) => model === BASKETS[0])!.id, value: 0 })
    follow(state, marco)
    assert.deepEqual([carrierOf(marco), marco.visit!.taken.reduce((sum, { units }) => sum + units, 0)], [carrier, pieces])
  }
})

test('CL-79: una corsia larga una casella sola non ferma e non rallenta chi spinge un carrello', () => {
  const minutes = (...walls: readonly Piece[]): number => {
    const { state } = shop(CARTS, ...walls), person = comesFor(state, [['rice', 13]]), start = state.now
    while (isHere(state, person)) pass(state, 0.1)
    assert.equal(carrierOf(person), 'cart')
    return state.now - start
  }
  // due muri di scaffali ai lati della strada che fa già: la corsia davanti al riso è larga una casella
  assert.equal(minutes(['wall-shelf-small', 3, 4, S], ['wall-shelf-small', 5, 4, S]), minutes())
})

test('CO-47, CO-51: una fila di carrelli tiene libero il suo fronte, e dalla strada ci si deve poter arrivare', () => {
  const state = shopWith(CARTS), row = { id: state.furniture.at(-1)!.id, model: CARTS[0], number: 1 }
  for (const col of [5, 6, 7]) assert.deepEqual(why(state, ['bollard', col, 13, S]), { code: 'place.noFront', furniture: row, side: 'front', others: 0 })
  // da una parte si può chiudere; dall'altra no: davanti ci sono le automobili, e di lì non si passa più
  put(state, ['bollard', 8, 13, S])
  assert.deepEqual(why(state, ['bollard', 4, 13, S]), { code: 'place.closesWay', to: row, others: 0 })
})
