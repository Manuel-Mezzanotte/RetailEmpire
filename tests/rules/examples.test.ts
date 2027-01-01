// Gli esempi in fondo ai capitoli che mettono insieme regole diverse, con i numeri dei documenti riscritti a mano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture, getGoods, holds, PAPER_BAGS } from '../../src/catalog'
import { advance, fingerprint, pack, readPage, unpack, type State } from '../../src/rules'
import { goToCheckout } from '../../src/rules/checkout/line'
import { applyDev } from '../../src/rules/commands/dev'
import { billOf } from '../../src/rules/goods/order'
import { moveUnits } from '../../src/rules/goods/move'
import { getById, type PersonState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { OrderLine } from '../../src/shared/commands'
import type { BuildPage, Quote } from '../../src/shared/pages/build'
import type { NoticesPage } from '../../src/shared/pages/notices'
import { sayNotice } from '../../src/text'
import { restock, story, work } from './errands'
import { E, S, put } from './placing'
import { at, must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, toDock, toShelf } from './stock'
import { come } from './visits'

const MILK = 'fresh-milk', DAY = 1_440_000, CLOSE = { do: 'shop.close' } as const, OPEN = { do: 'shop.open' } as const
const clockAt = (hour: number, minute = 0): number => (hour * 60 + minute) * 1_000
/** Un frigo con 24 bottiglie di latte e una cassa con le sue buste. */
function shop(bags: number): { readonly state: State; readonly fridge: Id; readonly till: Id } {
  const state = newShop(), fridge = put(state, ['fridge-single-door', 2, 2, S]), till = put(state, ['checkout-compact', 9, 9, E])
  for (const shelf of [1, 2, 3]) toShelf(state, fridge, shelf, MILK, 8)
  toShelf(state, till, 1, PAPER_BAGS, bags)
  return { state, fridge, till }
}
/** Un cliente a metà della spesa, con tante bottiglie già prese dal frigo. */
function halfway(state: State, fridge: Id, units: number): PersonState {
  const person = come(state, { group: state.nextId, list: [{ product: MILK, units: units + 1, matters: 'normal', went: null }], taken: units > 0 ? [{ product: MILK, units, price: 160 }] : [] })
  let left = units
  getById(state.furniture, fridge, 'il frigo').shelves.forEach((shelf, i) => {
    const some = shelf.product === MILK ? Math.min(left, shelf.units) : 0
    if (some > 0) moveUnits(state, { product: MILK, units: some, from: { at: 'onShelf', furniture: fridge, shelf: i + 1 }, to: { at: 'withCustomer', person: person.id } })
    left -= some
  })
  setWake(state, 'person', person, state.now)
  return person
}
const bagsAt = (state: State, till: Id): number => getById(state.furniture, till, 'la cassa').shelves[0].units
const sales = (state: State) => state.money.rows.filter(({ kind }) => kind === 'sale')
/** Va avanti finché succede, un decimo di minuto alla volta, e dice quando. */
function when(state: State, happens: () => boolean): number {
  for (let steps = 0; !happens(); steps++) { assert.ok(steps < 600, 'non succede mai'); pass(state, 0.1) }
  return state.now
}

test('PA-E3: si chiude venerdì alle 13: chi non ha niente esce, gli altri pagano; finché nessuno serve si resta «In chiusura», e alle 15 si riapre', () => {
  const { state, fridge, till } = shop(100), friday = 4 * DAY, usual = [{ from: 8 * 60, to: 20 * 60 }]
  advance(state, friday + clockAt(12, 59))
  must(state, { do: 'shop.hours', week: [usual, usual, usual, usual, [{ from: 8 * 60, to: 14 * 60 }, { from: 15 * 60, to: 22 * 60 }], usual, usual] })
  must(state, OPEN)
  // il terzo, che nel capitolo ha il carrello, qui ha molti più pezzi in mano: i carrelli arrivano nella fase 2
  const [empty, two, many] = [0, 2, 9].map((units) => halfway(state, fridge, units))
  advance(state, friday + clockAt(13))
  must(state, CLOSE)
  assert.deepEqual([empty, two, many].map(({ visit }) => visit!.leaving), [true, false, false])
  pass(state, 40)
  assert.deepEqual([state.people.includes(empty), sales(state).length, state.shop.state], [false, 0, 'closing'], 'alla cassa non c’è nessuno')
  must(state, work({ kind: 'serve', station: till }))
  when(state, () => state.shop.state === 'closed')
  assert.deepEqual(sales(state).map(({ amount }) => amount).sort((a, b) => a - b), [2 * 160, 9 * 160])
  assert.deepEqual([state.money.days.at(-1)!.closing, state.money.days.at(-1)!.causes], [1, []], 'il primo non è una rinuncia')
  assert.ok(state.now < friday + clockAt(15))
  advance(state, friday + clockAt(14, 59))
  assert.equal(state.shop.state, 'closed')
  advance(state, friday + clockAt(15))
  assert.equal(state.shop.state, 'open')
})

test('PA-E6: un frigo già pagato a cui mancano 47 minuti: riaprendo la partita ne mancano 47, e il saldo è lo stesso', () => {
  const state = newShop()
  const id = must(state, { do: 'furniture.buy', model: 'fridge-single-door', place: { ...at(5, 2), facing: S }, cost: 1_000_00 })
  pass(state, 2 * 60 - 47)
  const again = unpack(JSON.parse(JSON.stringify(pack(state)))), left = (one: State): number => getById(one.furniture, id, 'il frigo').wake! - one.now
  assert.deepEqual([left(again), again.money.balance], [47_000, 500_00])
  pass(again, 46.9)
  assert.equal(getById(again.furniture, id, 'il frigo').state, 'ghost')
  pass(again, 0.1)
  assert.equal(getById(again.furniture, id, 'il frigo').state, 'parcel')
})

test('PA-E7: una bottiglia di latte pagata e salvata: 23 bottiglie, 36.480,00 € e 1.450 XP anche dopo aver riaperto', () => {
  const { state, fridge, till } = shop(100), bottles = (one: State): number => onShelves(one, fridge).reduce((sum, shelf) => sum + (shelf?.[1] ?? 0), 0)
  applyDev(state, { do: 'dev.money', more: 36_478_40 - state.money.balance })
  Object.assign(state.growth, { level: 12, xp: 1_448 })
  assert.deepEqual([bottles(state), state.money.balance], [24, 36_478_40])
  goToCheckout(state, halfway(state, fridge, 1))
  must(state, work({ kind: 'serve', station: till }))
  when(state, () => sales(state).length === 1)
  const again = unpack(JSON.parse(JSON.stringify(pack(state))))
  assert.deepEqual([bottles(again), again.money.balance, again.growth.xp, again.growth.level], [23, 36_480_00, 1_450, 12])
  // che la stessa copia mandata due volte non cambi niente lo prova tests/save/saving.test.ts
  assert.equal(fingerprint(again), fingerprint(state))
})

test('SO-E7, SC-E1: i primi 1.500 €: una cassa, due scaffali, tre colli di riso, uno di penne e uno di buste: ne restano 519', () => {
  const state = newShop(), balance = (): number => state.money.balance
  const quote = (model: CatalogId): Quote => (readPage(state, { page: 'build', of: model }) as BuildPage).quote!
  const buy = (model: CatalogId, col: number, row: number, facing: 1 | 2, cost: number): Id => must(state, { do: 'furniture.buy', model, place: { ...at(col, row), facing }, cost })
  assert.equal(balance(), 1_500_00)
  const { width, depth } = getFurniture('checkout-compact')
  assert.deepEqual([width, depth, quote('checkout-compact').price, quote('checkout-compact').delivery], [1, 1, 600_00, 2 * 60_000])
  buy('checkout-compact', 9, 9, E, 600_00)
  assert.equal(balance(), 900_00)
  assert.equal(quote('wall-shelf-small').delivery, 60_000)
  const shelf = buy('wall-shelf-small', 2, 2, S, 150_00)
  assert.equal(balance(), 750_00)
  buy('wall-shelf-small', 3, 2, S, 150_00)
  assert.equal(balance(), 600_00)

  const goods: readonly OrderLine[] = [{ product: 'rice', crates: 3 }, { product: 'penne', crates: 1 }], bags: OrderLine = { product: PAPER_BAGS, crates: 1 }
  assert.deepEqual([3 * getGoods('rice').crate, getGoods('penne').crate, getGoods(PAPER_BAGS).crate], [30, 24, 100])
  assert.deepEqual([billOf(goods).goods, billOf([bags]).goods, billOf([...goods, bags])], [72_00, 5_00, { goods: 77_00, transport: 4_00, total: 81_00 }])
  must(state, { do: 'goods.order', lines: [...goods, bags], cost: 81_00 })
  assert.equal(balance(), 519_00)
  // uno scaffale tiene 30 pezzi; sei colli, quanti ne tiene lo scarico, costano 120 €, non 400
  assert.equal(holds(getFurniture('wall-shelf-small'), getGoods('rice')), 30)
  assert.deepEqual([state.dock.length, billOf([{ product: 'rice', crates: 6 }]).goods], [6, 120_00])
  pass(state, 3 * 60)
  assert.equal(atDock(state).filter(Boolean).length, 5)
  assert.equal(getById(state.furniture, shelf, 'lo scaffale').state === 'ghost', false)
})

test('CL-E21: finiscono le buste con il terzo cliente in fila: la cassa si ferma, il proprietario ne porta un collo, e il terzo paga', () => {
  const { state, fridge, till } = shop(2)
  toDock(state, 0, PAPER_BAGS, 100)
  must(state, work({ kind: 'serve', station: till }))
  for (let i = 0; i < 3; i++) goToCheckout(state, halfway(state, fridge, 4))
  const paid = (n: number): number => when(state, () => sales(state).length === n), first = paid(1)
  assert.equal(bagsAt(state, till), 1)
  // quattro pezzi: 1,2 minuti di spesa e uno per pagare; in più, chi è dietro fa un passo, 0,4 minuti
  assert.equal(paid(2) - first, 2_600)
  assert.equal(bagsAt(state, till), 0)
  pass(state, 1)
  assert.equal(sales(state).length, 2, 'la cassa è ferma')
  must(state, restock(till, 1))
  // 32 caselle fra andata e ritorno, un minuto per prendere il collo, due e mezzo per sistemare le buste
  assert.deepEqual(story(state), ['5.6 | 16,9 | take | d0 100', '13.8 | 8,9 | put | 2.1 100', '16.3 | 8,9 | fine'])
  assert.deepEqual([bagsAt(state, till), sales(state).length], [100, 2])
  const full = state.now
  must(state, work({ kind: 'serve', station: till }))
  assert.equal(paid(3) - full, 2_200)
  assert.equal(bagsAt(state, till), 99)
  // con 23 pezzi vorrebbe tre buste: prende l'unica rimasta
  const last = shop(1)
  goToCheckout(last.state, halfway(last.state, last.fridge, 23))
  must(last.state, work({ kind: 'serve', station: last.till }))
  when(last.state, () => sales(last.state).length === 1)
  assert.equal(bagsAt(last.state, last.till), 0)
})

test('SC-E15: le prime buste: l’avviso dice di ordinarle, poi di portarle, poi che le si sta portando, e quando sono nella cassa sparisce; fino ad allora non si apre', () => {
  const state = newShop(), till = put(state, ['checkout-compact', 9, 9, E]), shelf = put(state, ['wall-shelf-small', 2, 2, S])
  toShelf(state, shelf, 1, 'rice', 10)
  pass(state, 1)
  const notice = () => (readPage(state, { page: 'notices' }) as NoticesPage).notices.find(({ code }) => code === 'checkout.bags')
  const reads = (): unknown => { const one = notice(); return one && [sayNotice(one, 'it').first, sayNotice(one, 'it').second, one.goTo] }
  const shut = (then: string): void => { assert.deepEqual(order(state, OPEN), { ok: false, why: { code: 'open.noBags', then } }) }
  assert.deepEqual(reads(), ['Cassa 1: senza buste', 'Il negozio non può aprire. Ordina un collo di buste.', { page: { page: 'product', of: PAPER_BAGS } }])
  shut('order')
  toDock(state, 0, PAPER_BAGS, 100)
  pass(state, 1)
  assert.deepEqual(reads(), ['Cassa 1: senza buste', 'Il negozio non può aprire. Nel retro ci sono le buste: rifornisci.', { furniture: till }])
  shut('restock')
  must(state, restock(till, 1))
  pass(state, 1)
  assert.deepEqual(reads(), ['Cassa 1: senza buste', 'Il negozio non può aprire. Ci stai già portando le buste.', { furniture: till }])
  shut('coming')
  when(state, () => bagsAt(state, till) === 100)
  pass(state, 1)
  assert.equal(notice(), undefined)
  must(state, OPEN)
  sound(state)
})
