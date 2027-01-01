// Spostare e vendere un arredo: capitolo 2, «Spostare» e «Vendere».
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FURNITURE, getFurniture, getProduct, holds } from '../../src/catalog'
import { fingerprint, takeFrame, type State } from '../../src/rules'
import { resaleOf } from '../../src/rules/commands/furniture-sell'
import { fillOrder } from '../../src/rules/goods/storage'
import { closeNow, openNow } from '../../src/rules/hours/opening'
import { ownerOf } from '../../src/rules/people/owner'
import { leave } from '../../src/rules/people/people'
import { addFurniture } from '../../src/rules/plan/furniture'
import { isCheckout } from '../../src/rules/plan/kinds'
import { backFor } from '../../src/rules/plan/structure'
import { getById } from '../../src/rules/state'
import { cellNumber, lot, type Facing, type Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { customerAt } from './errands'
import { E, N, S, W, put, type Piece } from './placing'
import { inLot, must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, toDock, toShelf } from './stock'

const moving = (furniture: Id, col: number, row: number, facing: 0 | 1 | 2 | 3): Command => ({ do: 'furniture.move', furniture, place: { ...lot(col, row), facing } })
const selling = (furniture: Id, value: number): Command => ({ do: 'furniture.sell', furniture, value })
const pieceOf = (state: State, id: Id) => getById(state.furniture, id, 'l’arredo')
/** Un arredo già montato e pagato tanto. */
const owned = (state: State, [model, col, row, facing]: Piece, paid = getFurniture(model).price): Id =>
  addFurniture(state, { model, place: { ...lot(col, row), facing }, paid, state: 'ready' }).id
const refused = (state: State, command: Command): unknown => {
  const before = fingerprint(state), reply = order(state, command)
  assert.equal(fingerprint(state), before, 'un comando rifiutato non cambia niente (ME-102)')
  return reply.ok ? null : reply.why
}

test('CO-65 e CO-66: spostare è gratis e subito, e la merce va con lui', () => {
  const state = newShop(), fridge = owned(state, ['fridge-single-door', 5, 2, S])
  toShelf(state, fridge, 1, 'fresh-milk', 8)
  toShelf(state, fridge, 3, 'butter', 5)
  pieceOf(state, fridge).shelves[4].label = 'yogurt'
  const before = structuredClone(pieceOf(state, fridge)), balance = state.money.balance
  takeFrame(state)
  must(state, moving(fridge, 9, 7, E))
  assert.deepEqual(pieceOf(state, fridge), { ...before, place: { ...lot(9, 7), facing: E } })
  assert.deepEqual([state.money.balance, state.money.rows.length], [balance, 0])
  const [change] = takeFrame(state).changes
  assert.ok(change.is === 'furniture' && change.now?.place.col === lot(9, 7).col && change.now.shelves[0].units === 8, 'alla vista: il posto nuovo, gli stessi ripiani')
  // e da lì in poi il posto vecchio è libero, quello nuovo no
  put(state, ['wall-shelf-small', 5, 2, S])
  assert.deepEqual(refused(state, moving(fridge, 5, 2, S)), { code: 'place.taken', by: { model: 'wall-shelf-small', number: 1, id: state.furniture.at(-1)!.id } })
})

test('CO-65: mentre si sposta le sue caselle di adesso contano come libere: si gira sul posto, e si sposta di una', () => {
  const state = newShop(), shelf = owned(state, ['wall-shelf-large', 5, 5, S])
  must(state, moving(shelf, 5, 5, N))
  must(state, moving(shelf, 6, 5, N))
  must(state, moving(shelf, 6, 5, E))
  assert.deepEqual(pieceOf(state, shelf).place, { ...lot(6, 5), facing: E })
})

test('CO-65: si sposta anche senza un soldo, ma solo dove può stare', () => {
  const state = newShop(), shelf = owned(state, ['wall-shelf-small', 5, 5, S])
  state.money.start -= 200_000
  state.money.balance -= 200_000
  const place = { ...lot(6, 5), facing: S as Facing, note: 'nella partita entra solo il posto' }
  must(state, { do: 'furniture.move', furniture: shelf, place })
  place.col = 1
  assert.deepEqual(pieceOf(state, shelf).place, { ...lot(6, 5), facing: S })
  assert.deepEqual(refused(state, moving(shelf, 16, 4, S)), { code: 'place.wrongRoom', needs: 'sales' })
  assert.deepEqual(refused(state, moving(999, 6, 5, S)), { code: 'gone' })
})

test('CO-60 e CO-E6: la sagoma spostata alle 11:00 arriva lo stesso alle 12:00, nel posto nuovo', () => {
  const state = newShop()
  pass(state, 180)
  const fridge = must(state, { do: 'furniture.buy', model: 'fridge-single-door', place: { ...lot(5, 2), facing: S }, cost: 100_000 })
  pass(state, 60)
  must(state, moving(fridge, 8, 2, S))
  assert.deepEqual([pieceOf(state, fridge).state, pieceOf(state, fridge).wake], ['ghost', 12 * 60_000])
  pass(state, 59.9)
  assert.equal(pieceOf(state, fridge).state, 'ghost')
  pass(state, 0.1)
  assert.deepEqual([state.now, pieceOf(state, fridge).state, pieceOf(state, fridge).place], [12 * 60_000, 'parcel', { ...lot(8, 2), facing: S }])
  assert.deepEqual([state.money.balance, state.money.rows.length], [50_000, 1], 'pagato una volta sola')
  // anche un pacco si sposta gratis (CO-64)
  must(state, moving(fridge, 5, 2, S))
  assert.deepEqual([pieceOf(state, fridge).state, state.money.balance], ['parcel', 50_000])
})

test('chi sta dove si sposta un arredo si fa da parte (CO-50)', () => {
  const state = newShop(), shelf = owned(state, ['wall-shelf-small', 5, 5, S]), owner = ownerOf(state)
  owner.cell = cellNumber(lot(8, 5))
  must(state, moving(shelf, 8, 5, S))
  assert.deepEqual(inLot(owner.cell), [8, 4])
})

test('CO-70 e CO-E1: vendendo torna il 30% del prezzo pagato, al centesimo; un posto auto e una vetrata rendono l’80%', () => {
  const back = (model: string, paid = getFurniture(model).price) => resaleOf({ ...newShop().furniture[0], model, paid })
  assert.deepEqual(['checkout-compact', 'fridge-single-door', 'wall-shelf-large', 'parking-space'].map((model) => back(model)), [18_000, 30_000, 11_400, 40_000])
  assert.deepEqual([6_000, 15_000, 4_501, 4_502, 0].map(backFor), [4_800, 12_000, 3_601, 3_602, 0], 'al centesimo più vicino')
  // al centesimo più vicino, e del prezzo pagato: non di quello del catalogo
  assert.deepEqual([1, 5, 15_001, 0].map((paid) => back('wall-shelf-small', paid)), [0, 2, 4_500, 0])
  const state = newShop(), till = owned(state, ['checkout-compact', 9, 9, E])
  must(state, selling(till, 18_000))
  assert.equal(state.money.balance, 168_000)
  assert.deepEqual(state.money.rows.map(({ kind, amount, profit, about }) => [kind, amount, profit, about]), [['resale', 18_000, 0, 'checkout-compact']])
  assert.ok(state.furniture.every(({ id }) => id !== till))
})

test('ciò che si vende sparisce, e lascia il posto a un altro', () => {
  const state = newShop(), shelf = owned(state, ['wall-shelf-small', 5, 5, S])
  takeFrame(state)
  must(state, selling(shelf, 4_500))
  const gone = takeFrame(state).changes.find(({ is }) => is === 'furniture')
  assert.ok(gone?.is === 'furniture' && gone.now === null)
  assert.deepEqual(refused(state, selling(shelf, 4_500)), { code: 'gone' })
  must(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(5, 5), facing: S }, cost: 15_000 })
  sound(state)
})

test('CO-E2 e CO-72: 20 bottiglie vanno in magazzino e 4 allo scarico', () => {
  const state = newShop(), fridge = owned(state, ['fridge-single-door', 5, 2, S]), stock = owned(state, ['cold-storage-rack', 15, 2, S])
  for (const shelf of [1, 2, 3]) toShelf(state, fridge, shelf, 'fresh-milk', 8)
  // due moduli al freddo: uno pieno di burro, nell'altro resta posto per 20 bottiglie
  const milk = getProduct('fresh-milk'), most = holds(getFurniture('cold-storage-rack'), milk)
  toShelf(state, stock, 1, 'butter', 24)
  toShelf(state, stock, 2, 'fresh-milk', most - 20)
  for (let crate = 0; crate < 5; crate++) toDock(state, crate, 'rice', 1)
  must(state, selling(fridge, 30_000))
  assert.deepEqual(onShelves(state, stock), [['butter', 24], ['fresh-milk', most]])
  assert.deepEqual(atDock(state).slice(4), [['rice', 1], ['fresh-milk', 4]])
  assert.equal(state.money.balance, 180_000)
})

test('CO-E2 e CO-73: con magazzino e scarico pieni non si vende, e frigo, bottiglie e saldo non cambiano', () => {
  const state = newShop(), fridge = owned(state, ['fridge-single-door', 5, 2, S])
  for (const shelf of [1, 2, 3]) toShelf(state, fridge, shelf, 'fresh-milk', 8)
  for (let crate = 0; crate < 6; crate++) toDock(state, crate, 'rice', 1)
  assert.deepEqual(refused(state, selling(fridge, 30_000)), { code: 'sell.noRoom', units: 24 })
  assert.deepEqual(onShelves(state, fridge).slice(0, 4), [['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], null])
  // con un posto che ne tiene già 20, ne restano fuori 20: non si vende lo stesso
  state.dock[5] = null
  state.history.goods.find(({ product }) => product === 'rice')!.bought--
  toDock(state, 5, 'fresh-milk', 20)
  assert.deepEqual(refused(state, selling(fridge, 30_000)), { code: 'sell.noRoom', units: 20 })
})

test('CO-74: ciò che è in viaggio non si vende; il pacco arrivato sì, anche se non è montato', () => {
  const state = newShop(), shelf = must(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(5, 5), facing: S }, cost: 15_000 })
  assert.deepEqual(refused(state, selling(shelf, 4_500)), { code: 'sell.onTheWay' })
  pass(state, 60)
  must(state, selling(shelf, 4_500))
  assert.equal(state.money.balance, 150_000 - 15_000 + 4_500)
})

test('CO-76: l’ultima cassa pronta si vende solo a negozio Chiuso', () => {
  const state = newShop(), one = owned(state, ['checkout-compact', 9, 9, E]), other = owned(state, ['checkout-compact', 9, 7, E])
  put(state, ['checkout-compact', 9, 5, E], 'parcel')
  openNow(state)
  must(state, selling(one, 18_000))
  assert.deepEqual(refused(state, selling(other, 18_000)), { code: 'sell.lastCheckout' }, 'l’altra è ancora un pacco')
  must(state, selling(owned(state, ['wall-shelf-small', 5, 5, S]), 4_500))
  const last = customerAt(state)
  closeNow(state)
  assert.equal(state.shop.state, 'closing')
  assert.deepEqual(refused(state, selling(other, 18_000)), { code: 'sell.lastCheckout' })
  leave(state, last)
  must(state, { do: 'time.pause', on: true })          // esce per mano della prova: di solito lo fa una sua sveglia
  must(state, selling(other, 18_000))
})

test('una cassa è una postazione da cassiere, e nient’altro', () => {
  assert.deepEqual(FURNITURE.map(({ id }) => id).filter(isCheckout), ['checkout-belt-long', 'checkout-belt-short', 'checkout-compact', 'checkout-express'])
})

test('se la cifra letta sul pulsante non è più quella, si rifiuta e si dice quella giusta (SC-07)', () => {
  const state = newShop(), shelf = owned(state, ['wall-shelf-small', 5, 5, S])
  assert.deepEqual(refused(state, selling(shelf, 7_500)), { code: 'cost.changed', now: 4_500 })
})

test('ciò che c’è già sul piazzale non si sposta e non si vende ancora: si può dalla fase 2', () => {
  const state = newShop()
  for (const model of ['parking-space', 'sidewalk']) {
    const { id, place } = state.furniture.find((piece) => piece.model === model)!
    assert.deepEqual(refused(state, { do: 'furniture.move', furniture: id, place }), { code: 'impossible' })
    assert.deepEqual(refused(state, selling(id, 0)), { code: 'impossible' })
  }
})

test('i moduli si riempiono dal più basso, e alla stessa altezza da sinistra (ME-40)', () => {
  const numbers = (id: string) => fillOrder(FURNITURE.find((model) => model.id === id)!)
  // si contano dall'alto in basso, poi la colonna accanto: nel 118 il 2 è quello in basso, nel 124 l'1 è a sinistra e il 2 a destra
  assert.deepEqual([numbers('storage-rack-small'), numbers('cold-storage-rack')], [[2, 1], [1, 2]])
  assert.deepEqual(numbers('storage-rack-large'), [3, 6, 9, 2, 5, 8, 1, 4, 7])
  // cinque moduli su due caselle non si dividono in parti uguali: stanno uno sopra l'altro
  assert.deepEqual(numbers('storage-rack-medium'), [5, 4, 3, 2, 1])
})

/** Vende un frigo o uno scaffale con questa merce, e dice dove è finita. */
function sold(state: State, model: string, goods: readonly (readonly [product: string, units: number])[]): void {
  const id = owned(state, [model, 5, 5, S], 0)
  goods.forEach(([product, units], index) => { toShelf(state, id, index + 1, product, units) })
  must(state, selling(id, 0))
}

test('in magazzino: prima il modulo assegnato, poi quello che ne ha già, poi quelli vuoti, alla fine lo scarico (ME-40)', () => {
  const rack = (state: State, col: number): Id => owned(state, ['storage-rack-small', col, 2, S], 0)
  const state = newShop(), first = rack(state, 15), second = rack(state, 17), third = rack(state, 19)
  const most = holds(getFurniture('storage-rack-small'), getProduct('rice'))
  toShelf(state, first, 2, 'penne', 3)
  pieceOf(state, first).shelves[1].label = 'rice'          // assegnato, ma con la merce di prima: non prende niente (ME-42)
  toShelf(state, second, 1, 'rice', most - 1)              // libero, con posto per uno
  pieceOf(state, second).shelves[1].label = 'penne'        // vuoto, ma è di un altro
  toShelf(state, third, 1, 'rice', most - 1)
  pieceOf(state, third).shelves[0].label = 'rice'          // l'assegnato, con posto per uno
  pieceOf(state, third).shelves[1].label = 'penne'
  toDock(state, 0, 'rice', 1)
  const where = () => [first, second, third].map((id) => onShelves(state, id))
  sold(state, 'wall-shelf-small', [['rice', 1]])
  assert.deepEqual(where(), [[null, ['penne', 3]], [['rice', most - 1], null], [['rice', most], null]])
  sold(state, 'wall-shelf-small', [['rice', 1]])
  assert.deepEqual(where(), [[null, ['penne', 3]], [['rice', most], null], [['rice', most], null]])
  sold(state, 'wall-shelf-small', [['rice', 1]])
  assert.deepEqual(where(), [[['rice', 1], ['penne', 3]], [['rice', most], null], [['rice', most], null]])
  assert.deepEqual(atDock(state)[0], ['rice', 1], 'finché c’è posto in magazzino, allo scarico non ne arriva')
  // un collo si divide: quelli che non stanno nel modulo vanno allo scarico, dove si riuniscono (ME-41, ME-43)
  toShelf(state, first, 1, 'rice', most - 2)
  sold(state, 'wall-shelf-small', [['rice', 4]])
  assert.deepEqual([where()[0], atDock(state)[0]], [[['rice', most], ['penne', 3]], ['rice', 4]])
})

test('fra due moduli uguali vince l’arredo comprato prima; ciò che non ci sta va allo scarico, un prodotto per posto (ME-40, ME-43)', () => {
  const state = newShop(), rack = owned(state, ['storage-rack-small', 15, 2, S], 0), later = owned(state, ['storage-rack-small', 17, 2, S], 0)
  sold(state, 'wall-shelf-small', [['rice', 3]])
  assert.deepEqual([onShelves(state, rack), onShelves(state, later)], [[null, ['rice', 3]], [null, null]], 'il più in basso del primo')
  // il latte vuole il freddo: qui non ce n'è, e va allo scarico. I pezzi sfusi si riuniscono, al massimo un collo
  toDock(state, 2, 'fresh-milk', 20)
  sold(state, 'fridge-single-door', [['fresh-milk', 8], ['butter', 2], ['fresh-milk', 6]])
  assert.deepEqual(atDock(state), [['fresh-milk', 10], ['butter', 2], ['fresh-milk', 24], null, null, null])
})

test('senza magazzino la merce va tutta allo scarico (ME-45); un deposito ancora da montare non conta', () => {
  const state = newShop()
  put(state, ['storage-rack-small', 15, 2, S], 'parcel')
  sold(state, 'wall-shelf-small', [['rice', 3]])
  assert.deepEqual(atDock(state)[0], ['rice', 3])
})

test('vendendo un arredo da deposito la sua merce va negli altri, non in quello che se ne va', () => {
  const state = newShop(), one = owned(state, ['storage-rack-small', 15, 2, S]), other = owned(state, ['storage-rack-small', 17, 2, W])
  toShelf(state, one, 1, 'rice', 7)
  toShelf(state, one, 2, 'penne', 4)
  must(state, selling(one, 7_800))
  assert.deepEqual(onShelves(state, other), [['penne', 4], ['rice', 7]])
  sound(state)
})
