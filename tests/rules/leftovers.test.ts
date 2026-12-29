// L'olio d'oliva si vendeva dalla partenza, e adesso si compra più avanti (decisione 83). Una partita cominciata prima può averne ancora in
// magazzino o su un ripiano: si apre, si vende fino all'ultima bottiglia, e non se ne ordina altro.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { getProduct } from '../../src/catalog'
import { advance, pack, readPage, snapshot, unpack, type SavedGame, type State } from '../../src/rules'
import { whereIs } from '../../src/rules/goods/count'
import { openFamily } from '../../src/rules/growth/open'
import { accepts, type Visit } from '../../src/rules/money/accept'
import type { AssignPage } from '../../src/shared/pages/assign'
import type { NoticesPage } from '../../src/shared/pages/notices'
import type { OrderPage } from '../../src/shared/pages/order'
import type { PricesPage } from '../../src/shared/pages/prices'
import type { ProductPage } from '../../src/shared/pages/product'
import { assign, instead, label, restock, work } from './errands'
import { E, S, put, shopWith } from './placing'
import { must, newShop, order, pass, sound } from './shop'
import { onTheWay, toDock, toShelf } from './stock'
import { sala, shopper } from './visits'

const OIL = 'olive-oil', HOUR = 60_000, DAY = 24 * HOUR
const left = (state: State): number => Object.values(whereIs(state)(OIL)).reduce((sum, units) => sum + units, 0)
/** Quanti ne sono finiti su uno scontrino, da sempre: il registro tiene solo gli ultimi giorni. */
const sold = (state: State): number => state.history.goods.find(({ product }) => product === OIL)?.billed ?? 0
const priced = (state: State): boolean => (readPage(state, { page: 'prices' }) as PricesPage).items.some(({ product }) => product === OIL)
const ordered = (state: State): boolean => (readPage(state, { page: 'order' }) as OrderPage).items.some(({ product }) => product === OIL)
const page = (state: State): ProductPage => readPage(state, { page: 'product', of: OIL }) as ProductPage
const choices = (state: State, furniture: number): readonly string[] => (readPage(state, { page: 'assign', of: furniture, shelves: [1] }) as AssignPage).choices.map(({ product }) => product)
const missing = (state: State): readonly unknown[] => (readPage(state, { page: 'notices' }) as NoticesPage).notices.filter(({ code, about }) => code === 'product.missing' && about === OIL)
const nope = { ok: false, why: { code: 'impossible' } }

/** Come una partita di prima: 24 bottiglie in magazzino, le buste alla cassa, e uno scaffale con la pasta. */
function oldGame() {
  const state = shopWith(['checkout-compact', 9, 9, E], ['storage-rack-small', 16, 2, S]), [till, rack] = state.furniture.slice(-2).map(({ id }) => id)
  const pasta = put(state, ['wall-shelf-small', 2, 2, S]), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  toShelf(state, till, 1, 'paper-bags', 500)
  toShelf(state, rack, 1, OIL, 24)
  label(state, pasta, 'spaghetti')
  return { state, till, shelf }
}

test('decisione 83: chi comincia adesso l’olio non lo trova da nessuna parte, e non lo può ordinare né assegnare', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  assert.deepEqual([ordered(state), priced(state), choices(state, shelf).includes(OIL)], [false, false, false])
  assert.deepEqual(order(state, assign(shelf, [1], OIL)), nope)
  assert.deepEqual(order(state, { do: 'goods.order', lines: [{ product: OIL, crates: 1 }], cost: 4_040 }), nope)
  assert.deepEqual(order(state, { do: 'price.set', product: OIL, price: 500 }), nope)
  assert.deepEqual([getProduct(OIL).price, getProduct(OIL).cost], [490, 320])
})

test('decisione 83: le bottiglie già in magazzino si assegnano, si vendono fino all’ultima, e i conti tornano; riordinarle no', () => {
  const { state, till, shelf } = oldGame(), serve = work({ kind: 'serve', station: till })
  assert.deepEqual([ordered(state), priced(state), choices(state, shelf).includes(OIL)], [false, true, true])
  assert.deepEqual([page(state).stockroom, page(state).can.order], [24, { code: 'impossible' }])
  assert.deepEqual(order(state, { do: 'goods.order', lines: [{ product: OIL, crates: 1 }], cost: 4_040 }), nope)
  must(state, assign(shelf, [1], OIL))
  must(state, { do: 'price.set', product: OIL, price: 450 })
  // il nodo dell'olio non c'è ancora: assegnarlo non fa chiedere anche il caffè e i pomodori
  assert.deepEqual(state.growth.families.map(({ node }) => node), ['start'])
  must(state, restock(shelf, 1))
  must(state, { do: 'shop.open' })
  must(state, serve)
  for (const end = state.now + 40 * DAY; left(state) > 0 && state.now < end;) {
    // sul ripiano ce ne stanno venti: le ultime le porta quando si è svuotato
    if (whereIs(state)(OIL).onShelf === 0 && whereIs(state)(OIL).inStockroom > 0 && state.tasks.length < 2) { instead(state, restock(shelf, 1)); must(state, serve) }
    advance(state, state.now + 3 * HOUR)
    sound(state)
    assert.equal(left(state) + sold(state), 24, 'nessuna bottiglia nasce o sparisce')
  }
  assert.deepEqual([left(state), sold(state)], [0, 24])
  // finito, il cartellino resta (ME-49): nessuno lo chiede più, nessun avviso dice di ordinarlo, e il ripiano si dà ad altro
  advance(state, state.now + 2 * DAY)
  sound(state)
  assert.deepEqual([missing(state), priced(state), ordered(state), state.visits.photo?.asked.includes(OIL) ?? false], [[], false, false, false])
  assert.deepEqual([page(state).displayed, page(state).can.order], [0, { code: 'impossible' }])
  assert.equal(Object.hasOwn(snapshot(state).prices, OIL), true, 'la vista conosce il prezzo di ciò che è costruito')
  assert.deepEqual(order(state, assign(shelf, [1], OIL)), nope)
  must(state, assign(shelf, [1], 'rice'))
})

test('decisione 83: conta anche l’olio in viaggio o allo scarico, e una partita così si salva e si riapre', () => {
  for (const arrive of [(state: State) => { onTheWay(state, 30, [[OIL, 12]]) }, (state: State) => { toDock(state, 0, OIL, 12) }]) {
    const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S])
    arrive(state)
    must(state, assign(shelf, [1], OIL))
    const again = unpack(JSON.parse(JSON.stringify(pack(state))) as SavedGame)
    sound(again)
    assert.deepEqual([left(again), choices(again, shelf).includes(OIL)], [12, true])
  }
})

test('decisione 83: nelle partite messe da parte l’olio c’è ancora tutto; dove era già finito, l’avviso di ordinarlo si chiude', () => {
  const read = (name: string): State => unpack(JSON.parse(readFileSync(path.resolve(import.meta.dirname, `../saves/${name}.format-4.json`), 'utf8')) as SavedGame)
  const plan = read('full-plan'), rack = plan.furniture.find(({ model, shelves }) => model.startsWith('storage') && shelves.some(({ product }) => product === OIL))!
  assert.deepEqual([left(plan), priced(plan), whereIs(plan)(OIL).inStockroom], [86, true, 24])
  must(plan, assign(rack.id, [2], OIL))
  const tenth = read('tenth-day')
  assert.ok(tenth.furniture.some(({ shelves }) => shelves.some(({ label: its }) => its === OIL)))
  advance(tenth, tenth.now + HOUR)
  sound(tenth)
  assert.deepEqual([left(tenth), missing(tenth)], [0, []])
})

test('CL-39: finita la merce rimasta nessuno la cerca più, nemmeno chi l’aveva nella lista del mattino, e non è una vendita persa', () => {
  interface Came { readonly minute: number; readonly visit: Visit; readonly list: readonly string[] }
  /** Una giornata con tante bottiglie quante ne dicono i ripiani: chi esce di casa, con che lista, e il minuto in cui sono finite. */
  const day = (...bottles: readonly number[]) => {
    const { state } = sala([2, 'salt', 20], [4, 'spaghetti', 20], [6, 'rice', 20], ...bottles.map((units, at) => [8 + 2 * at, OIL, units] as const))
    toShelf(state, state.furniture.find(({ model }) => model === 'checkout-compact')!.id, 1, 'paper-bags', 20)
    openFamily(state, getProduct('rice').node)
    // una partita in cui, finito l'olio, c'è anche chi aveva nella lista solo quello e qualcosa che per lui è troppo caro anche al prezzo consigliato
    Object.assign(state, { seed: 3 })
    must(state, { do: 'shop.open' })
    const came: Came[] = []
    let over = Infinity
    for (let minute = 0; minute < 10 * 60; minute++) {
      advance(state, state.now + 1_000)
      if (minute % 10 === 0) sound(state)
      if (over === Infinity && whereIs(state)(OIL).onShelf === 0) over = minute
      for (const { visit } of state.people) if (visit && !came.some(({ visit: { group } }) => group === visit.group)) came.push({ minute, visit, list: visit.list.map(({ product }) => product) })
    }
    return { state, over, came }
  }
  const plenty = day(20, 20), few = day(2), after = (came: readonly Came[]): readonly Came[] => came.filter(({ minute }) => minute > few.over)
  assert.equal(plenty.over, Infinity)
  assert.equal(few.state.visits.photo?.asked.includes(OIL), true, 'la fotografia del mattino l’olio ce l’ha')
  const lists = after(plenty.came), wanted = lists.filter(({ list }) => list.includes(OIL))
  /** Se senza l'olio esce di casa lo stesso: gli resta qualcosa, e a quel prezzo lo prenderebbe. */
  const comesAnyway = ({ visit, list }: Came): boolean => list.some((product) => product !== OIL && accepts(plenty.state, visit, product, getProduct(product).price))
  assert.deepEqual([wanted.some(comesAnyway), wanted.some(({ list }) => list.length === 1), wanted.some((one) => one.list.length > 1 && !comesAnyway(one))], [true, true, true], 'nella giornata ci sono tutti e tre i casi')
  // gli altri articoli e gli altri clienti sono gli stessi, anche se i prodotti in sala non sono più quattro
  assert.deepEqual(after(few.came).map(({ visit: { group }, list }) => [group, list]), lists.filter(comesAnyway).map(({ visit: { group }, list }) => [group, list.filter((product) => product !== OIL)]))
  assert.deepEqual(few.state.money.days[0].causes.filter(({ product }) => product === OIL), [])
})

test('CL-39: l’ultima bottiglia finisce mentre un altro cliente la cerca: se ne va, o paga il resto, e non è una vendita persa', () => {
  const { state } = sala([4, OIL, 1], [6, 'rice', 5]), first = shopper(state, [OIL], [4, 3]), next = shopper(state, [OIL], [5, 3]), more = shopper(state, [OIL, 'rice'], [6, 4])
  pass(state, 0.1)
  assert.equal(first.gesture?.kind, 'pick', 'la sta già prendendo: è sua')
  pass(state, 3)
  sound(state)
  assert.deepEqual([first.visit!.taken.map(({ product }) => product), next.visit!.list, next.visit!.leaving], [[OIL], [], true])
  assert.deepEqual([more.visit!.list.map(({ product }) => product), more.visit!.taken.map(({ product }) => product)], [['rice'], ['rice']])
  assert.deepEqual(state.money.days[0].causes, [])
})

test('CL-59: finché dell’olio ce n’è ancora in magazzino, chi trova il ripiano vuoto non compra, e quella è una vendita persa', () => {
  const { state } = sala([4, 'rice', 5]), shelf = put(state, ['wall-shelf-small', 6, 2, S]), rack = put(state, ['storage-rack-small', 16, 2, S])
  toShelf(state, rack, 1, OIL, 24)
  must(state, assign(shelf, [1], OIL))
  shopper(state, [OIL], [6, 3])
  pass(state, 2)
  assert.deepEqual(state.money.days[0].causes.map(({ cause, product, customers }) => [cause, product, customers]), [['missing', OIL, 1]])
})
