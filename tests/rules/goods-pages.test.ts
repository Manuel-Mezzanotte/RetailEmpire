// Le pagine della merce (docs/tecnica/formati.md, 6): «Ordina», il carrello, gli ordini inviati, il magazzino, le schede di un prodotto,
// dello scarico e del camion. Nella situazione degli esempi finti devono dire le stesse cose.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture } from '../../src/catalog'
import { advance, readPage, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { send } from '../../src/rules/goods/deliveries'
import { moveUnits } from '../../src/rules/goods/move'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import { getById } from '../../src/rules/state'
import { cellNumber, type CatalogId, type Id } from '../../src/shared/basics'
import type { OrderLine } from '../../src/shared/commands'
import type { PageBase, PageRequest } from '../../src/shared/pages'
import type { CartPage } from '../../src/shared/pages/cart'
import type { DockPage } from '../../src/shared/pages/dock'
import type { ShelfCard } from '../../src/shared/pages/furniture'
import type { OrderPage } from '../../src/shared/pages/order'
import type { OrdersPage } from '../../src/shared/pages/orders'
import type { ProductPage } from '../../src/shared/pages/product'
import type { StockroomPage } from '../../src/shared/pages/stockroom'
import type { TruckPage } from '../../src/shared/pages/truck'
import { EXAMPLES, PAGES } from '../../src/stand-in/rules/pages'
import { known } from '../shared/not-filled'
import { assign, buyFrom, label as assignFirst, restockProduct, work } from './errands'
import { E, S, put } from './placing'
import { payAll } from './sales'
import { at, must, newShop, order, pass } from './shop'
import { atDock, onTheWay, toDock, toHand, toShelf } from './stock'

const FAKE = known({ ...PAGES, ...EXAMPLES })
const read = <Page extends PageBase>(state: State, request: PageRequest): Page => readPage(state, request) as Page
/** Senza l'istante, che dipende dalla partita. */
const still = (page: PageBase | null): unknown => ({ ...page, at: 0 })
const lines = (...goods: readonly (readonly [product: CatalogId, crates: number])[]): readonly OrderLine[] => goods.map(([product, crates]) => ({ product, crates }))
const cartOf = (state: State, ...goods: readonly (readonly [product: CatalogId, crates: number])[]): CartPage => read(state, { page: 'cart', cart: lines(...goods) })
const withBalance = (state: State, balance: number): State => { applyDev(state, { do: 'dev.money', more: balance - state.money.balance }); return state }
const label = (state: State, furniture: Id, shelf: number, product: CatalogId): void => { getById(state.furniture, furniture, 'l’arredo').shelves[shelf - 1].label = product }
/** Le 08:40 del giorno 1, l'ora degli esempi. */
const MORNING = 520_000

test('«Ordina» è la griglia di SC-77: quanti pezzi ha un collo, quanto costa intero, quanti ce ne sono già e quanti ne arrivano', () => {
  const state = newShop(), items = () => read<OrderPage>(state, { page: 'order' }).items, rice = () => { const { have, coming } = items().find(({ product }) => product === 'rice')!; return [have, coming] }
  assert.deepEqual(still(read(state, { page: 'order' })), still(FAKE.order.empty))
  toShelf(state, put(state, ['wall-shelf-small', 2, 2, S]), 1, 'spaghetti', 12)
  toDock(state, 0, 'rice', 4)
  onTheWay(state, 60, [['rice', 10]])
  assert.deepEqual(still(read(state, { page: 'order' })), still(FAKE.order.full))
  // «quanti il negozio ne ha già» vuol dire ovunque: allo scarico, in magazzino, in mano a chi li porta e in quella di un cliente
  toShelf(state, put(state, ['storage-rack-small', 15, 2, S]), 1, 'rice', 20)
  toHand(state, 'rice', 3)
  const customer = enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0 })
  const shelf = put(state, ['wall-shelf-small', 3, 2, S])
  toShelf(state, shelf, 1, 'rice', 5)
  moveUnits(state, { product: 'rice', units: 2, from: { at: 'onShelf', furniture: shelf, shelf: 1 }, to: { at: 'withCustomer', person: customer.id } })
  assert.deepEqual(rice(), [4 + 20 + 3 + 5, 10])
})

test('ME-28: prima di pagare si leggono colli, pezzi, merce, trasporto, totale, ore di arrivo, saldo dopo, e dove andranno i colli', () => {
  const state = withBalance(newShop(), 61_240)
  put(state, ['wall-shelf-small', 2, 2, S])
  put(state, ['checkout-compact', 9, 9, E])
  advance(state, MORNING)
  assert.deepEqual(still(cartOf(state, ['spaghetti', 1], ['penne', 1])), still(FAKE.cart.full))
  assert.deepEqual(still(cartOf(state)), still(FAKE.cart.empty), 'tolto l’ultimo collo')
  // a un arredo da deposito con posto per cento spaghetti: due colli e mezzo entrano, e quello diviso conta allo scarico (ME-41)
  const rack = put(state, ['storage-rack-small', 15, 2, S])
  toShelf(state, rack, 1, 'rice', 100)
  toShelf(state, rack, 2, 'spaghetti', 50)
  const { stockroom, dock, crates, units, goods, transport, total, after, arrivals } = cartOf(state, ['spaghetti', 3], ['salt', 1])
  assert.deepEqual([crates, units, stockroom, dock], [4, 80, 2, 2])
  assert.deepEqual([goods, transport, total, after], [3 * 2_000 + 800, 350, 7_150, 61_240 - 7_150])
  assert.deepEqual(arrivals, [{ at: MORNING + 120_000, crates: 4 }])
  // l'ora è a minuti interi: ordinando a metà delle 08:41 arriva alle 10:41
  advance(state, MORNING + 1_500)
  assert.deepEqual(cartOf(state, ['salt', 1]).arrivals, [{ at: MORNING + 1_000 + 120_000, crates: 1 }])
})

test('ciò che il carrello dice è ciò che fa il comando: con lo stesso totale paga, e per lo stesso motivo rifiuta (ME-102, SC-10)', () => {
  const state = withBalance(newShop(), 15_000)
  // sette colli allo scarico non ci stanno: si legge l'ordine più piccolo, e con un clic è quello il carrello
  const seven = cartOf(state, ['rice', 5], ['salt', 2])
  assert.deepEqual([seven.can.pay, seven.smaller, seven.stockroom, seven.dock], [{ code: 'order.noRoom', crates: 1, fits: 6 }, lines(['rice', 5], ['salt', 1]), 0, 6])
  assert.deepEqual([seven.crates, seven.total], [7, 5 * 2_000 + 2 * 800 + 500], 'i conti sono quelli del carrello com’è, non di quello più piccolo')
  const six = cartOf(state, ['rice', 5], ['salt', 1])
  assert.deepEqual([six.can.pay, six.smaller, six.after], [null, null, 15_000 - six.total])
  must(state, { do: 'goods.order', lines: lines(['rice', 5], ['salt', 1]), cost: six.total })
  assert.equal(state.money.balance, six.after)
  // e poi non ci sta più niente
  assert.deepEqual([cartOf(state, ['salt', 1]).smaller, cartOf(state, ['salt', 1]).can.pay], [[], { code: 'order.noRoom', crates: 1, fits: 0 }])
  // senza abbastanza soldi un saldo dopo non c'è
  const poor = cartOf(withBalance(newShop(), 2_199), ['rice', 1])
  assert.deepEqual([poor.after, poor.can.pay, poor.short, poor.smaller], [null, { code: 'money.short', missing: 1 }, null, null])
  const last = cartOf(withBalance(newShop(), 2_200), ['rice', 1])
  assert.deepEqual([last.after, last.can.pay], [0, null], 'fino all’ultimo centesimo si può')
  // un carrello che non è un ordine non c'è: non lo sarebbe nemmeno per il comando
  for (const wrong of [lines(['rice', 0]), lines(['sofas', 1]), lines(['rice', 1], ['rice', 2]), lines(['nessuno', 1])]) assert.equal(readPage(state, { page: 'cart', cart: wrong }), null)
  assert.deepEqual(still(readPage(state, { page: 'cart' })), still(cartOf(state)), 'senza carrello è vuoto')
})

test('ME-24: del prodotto si legge quale arredo manca in sala, finché non se n’è comprato uno; ordinarlo si può lo stesso', () => {
  const state = newShop(), lacking = (...products: readonly CatalogId[]) => cartOf(state, ...products.map((product) => [product, 1] as const)).lacking
  const pasta = { product: 'penne', category: 'shelving' }, milk = { product: 'fresh-milk', category: 'refrigeration' }, bags = { product: 'paper-bags', category: 'checkouts' }
  assert.deepEqual(lacking('penne', 'fresh-milk', 'paper-bags'), [pasta, milk, bags])
  assert.equal(cartOf(state, ['fresh-milk', 1]).can.pay, null)
  // un deposito non basta: da lì non si vende
  put(state, ['cold-storage-rack', 15, 2, S])
  assert.deepEqual(lacking('penne', 'fresh-milk'), [pasta, milk])
  // appena pagato c'è, anche se deve ancora arrivare
  put(state, ['fridge-single-door', 5, 2, S], 'ghost')
  assert.deepEqual(lacking('penne', 'fresh-milk', 'paper-bags'), [pasta, bags])
  put(state, ['checkout-compact', 9, 9, E], 'parcel')
  assert.deepEqual(lacking('paper-bags', 'penne'), [pasta])
  put(state, ['gondola-small', 5, 6, S])
  assert.deepEqual(lacking('penne', 'fresh-milk', 'paper-bags'), [])
})

test('che cosa manca, prima di pagare: le buste, se non ce n’è da nessuna parte, e i soldi per ciò che serve ancora (SC-201, SO-13)', () => {
  const state = newShop(), without = (...products: readonly CatalogId[]) => cartOf(state, ...products.map((product) => [product, 1] as const)).withoutBags
  assert.deepEqual([without('rice'), without('rice', 'paper-bags'), without()], [true, false, false])
  const { arrives } = onTheWay(state, 60, [['paper-bags', 100]])
  assert.equal(without('rice'), false, 'sono in viaggio')
  advance(state, arrives)
  assert.deepEqual([atDock(state)[0], without('rice')], [['paper-bags', 100], false])
  // un collo di riso sono 22 €: dopo non bastano per una cassa, che ne costa 600
  const short = (balance: number, prepare: (state: State) => void, ...goods: readonly (readonly [CatalogId, number])[]) => {
    const shop = withBalance(newShop(), balance)
    prepare(shop)
    return cartOf(shop, ...goods).short
  }
  const nothing = (): void => {}, till = (shop: State): void => { put(shop, ['checkout-compact', 9, 9, E], 'ghost') }
  assert.deepEqual([short(62_199, nothing, ['rice', 1]), short(62_200, nothing, ['rice', 1])], ['checkout', null])
  // la merce c'è, è quella dell'ordine: resta un collo di buste, 5 € più 2 € di trasporto
  assert.deepEqual([short(2_200 + 699, till, ['rice', 1]), short(2_200 + 700, till, ['rice', 1])], ['bags', null])
  assert.equal(short(2_750, till, ['rice', 1], ['paper-bags', 1]), null, 'nell’ordine c’è tutto')
  // con le sole buste manca la merce: anche il collo meno caro costa di più di un euro
  assert.equal(short(700 + 100, till, ['paper-bags', 1]), 'goods')
})

test('gli ordini inviati: una riga per consegna, dalla prima che arriva; con quanto manca, che cala di un minuto alla volta (SC-79)', () => {
  const state = newShop(), page = () => read<OrdersPage>(state, { page: 'orders' }), { at: now } = FAKE.orders.full
  assert.deepEqual(still(page()), still(FAKE.orders.empty))
  advance(state, now - 50_000)
  send(state, 31, lines(['rice', 1]))
  advance(state, now)
  send(state, 34, lines(['spaghetti', 1], ['penne', 1]))
  assert.deepEqual(still(page()), still(FAKE.orders.full))
  advance(state, now + 100)
  assert.deepEqual(page().deliveries.map(({ left }) => left), [70_000, 120_000], 'un minuto cominciato conta intero')
  advance(state, now + 60_000)
  assert.deepEqual(page().deliveries.map(({ left }) => left), [10_000, 60_000])
  // ciò che è arrivato ma non è sceso è sempre in cima: 0 minuti, e solo i pezzi che restano a bordo
  const full = newShop(), waiting = () => read<OrdersPage>(full, { page: 'orders' }).deliveries
  for (const crate of [0, 1, 2, 3, 4]) toDock(full, crate, 'salt', 20)
  onTheWay(full, 60, [['flour', 12]])
  const { arrives, orderId } = onTheWay(full, 30, [['rice', 25]])
  assert.deepEqual(waiting().map(({ goods: [{ product }] }) => product), ['rice', 'flour'], 'il più nuovo arriva prima')
  advance(full, arrives + 500)
  assert.deepEqual(waiting()[0], { order: orderId, arrives, left: 0, goods: [{ product: 'rice', units: 15, crates: 2 }] })
  assert.deepEqual(waiting().map(({ left }) => left), [0, 30_000])
})

/** Di un modulo i pulsanti arrivano con «Assegna prodotto»: qui conta solo quali sono. */
const withoutCan = ({ racks, ...page }: StockroomPage): unknown => ({
  ...page, at: 0, racks: racks.map(({ model, number, shelves }) => ({ model, number, shelves: shelves.map(({ can, ...shelf }: ShelfCard) => ({ ...shelf, buttons: Object.keys(can).sort() })) })),
})

test('ME-37: «Magazzino» mostra tutto ciò che c’è nel retro, un prodotto per riga, qualunque scaffale lo tenga (SC-80, SC-81)', () => {
  const state = newShop(), page = () => read<StockroomPage>(state, { page: 'stockroom' })
  assert.deepEqual(still(page()), still(FAKE.stockroom.empty))
  const rack = put(state, ['storage-rack-small', 15, 2, S])
  toShelf(state, rack, 1, 'spaghetti', 100)
  label(state, rack, 1, 'spaghetti')
  toShelf(state, rack, 2, 'rice', 40)
  toDock(state, 0, 'flour', 12)
  toDock(state, 1, 'flour', 6)
  onTheWay(state, 60, [['rice', 10], ['fresh-milk', 48]])
  assert.deepEqual(withoutCan(page()), withoutCan(FAKE.stockroom.full))
  // un secondo scaffale, in un altro punto del retro: è lo stesso magazzino. Quello ancora da montare no
  const other = put(state, ['storage-rack-small', 18, 6, S])
  put(state, ['storage-rack-small', 15, 6, S], 'parcel')
  toShelf(state, other, 2, 'spaghetti', 30)
  toShelf(state, other, 1, 'paper-bags', 100)
  assert.deepEqual(page().racks.map(({ id, number }) => [id, number]), [[rack, 1], [other, 2]])
  const { space, shelves } = getFurniture('storage-rack-small')
  assert.equal(page().room.space, 2 * shelves * space)
  // pasta e riso occupano cento, anche i dieci in arrivo; una busta dieci
  assert.equal(page().room.free, 2 * shelves * space - (100 + 40 + 10 + 30) * 100 - 100 * 10)
  // un modulo assegnato ha la sua riga anche da vuoto: lo yogurt è da riordinare, e sta in cima (ME-70); le buste sono in fondo, il resto è com'è scritto nel catalogo
  const cold = put(state, ['cold-storage-rack', 16, 9, S])
  toShelf(state, cold, 1, 'butter', 1)
  label(state, cold, 2, 'yogurt')
  assert.deepEqual(page().goods.map(({ product, stockroom, dock, coming }) => [product, stockroom, dock, coming]), [
    ['yogurt', 0, 0, 0], ['spaghetti', 130, 0, 0], ['rice', 40, 0, 10], ['flour', 0, 18, 0], ['fresh-milk', 0, 0, 48], ['butter', 1, 0, 0], ['paper-bags', 100, 0, 0],
  ])
  // ciò che è in sala qui non si vede: il magazzino è il retro. Si vede solo quando è da riordinare: su quel ripiano ne stanno 24 (ME-105)
  const shelf = put(state, ['wall-shelf-small', 2, 2, S])
  toShelf(state, shelf, 1, 'vinegar', 13)
  assert.ok(!page().goods.some(({ product }) => product === 'vinegar'))
  buyFrom(state, shelf, 1, 'vinegar', 1)
  assert.deepEqual(page().goods.find(({ product }) => product === 'vinegar'), { product: 'vinegar', stockroom: 0, dock: 0, coming: 0, stock: { have: 12, min: 12, max: 24, space: 24, module: false, crates: 1 } })
})

test('la scheda dello scarico: i sei posti uno per uno, quanto posto resta in magazzino, e prima di tutto ciò che è rimasto sul camion (SC-59)', () => {
  const state = newShop(), page = () => read<DockPage>(state, { page: 'dock' })
  // «Sposta» le regole vere non lo fanno ancora (CO-37)
  const drawn = (example: DockPage) => still({ ...example, can: { ...example.can, move: { code: 'impossible' } } } as DockPage)
  assert.deepEqual(still(page()), drawn(FAKE.dock.empty))
  const rack = put(state, ['storage-rack-small', 15, 2, S])
  toShelf(state, rack, 1, 'spaghetti', 100)
  toShelf(state, rack, 2, 'rice', 50)
  const goods = [['fresh-milk', 24], ['fresh-milk', 6], ['rice', 10], ['penne', 24], ['flour', 7]] as const
  goods.forEach(([product, units], crate) => { toDock(state, crate, product, units) })
  assert.deepEqual(still(page()), drawn(FAKE.dock.full))
  toDock(state, 5, 'salt', 20)
  assert.deepEqual(page().says, { code: 'dock.full' })
  // in magazzino restano cinquanta posti; quindici li prende già il riso che arriva (ME-33)
  onTheWay(state, 30, [['rice', 15]])
  assert.deepEqual(page().room, { free: 3_500, space: 20_000 })
  // e di altri 65 ne entrano 35: gli altri trenta restano a bordo
  advance(state, onTheWay(state, 40, [['rice', 65]]).arrives)
  assert.deepEqual([page().says, page().room.free], [{ code: 'dock.holding', crates: 3 }, 0])
  // di ciò che è qui non entra niente: penne, farina, sale e riso non hanno più posto, e il latte non ha nemmeno uno scaffale per lui (ME-102)
  const needsCold = { code: 'rack.needed', product: 'fresh-milk', keeps: 'cold' }
  assert.deepEqual([page().coming, page().can.store], [false, needsCold])
  // con un altro scaffale sì; mentre il proprietario ci pensa, al posto del pulsante c'è la riga che lo dice (SC-57)
  put(state, ['storage-rack-small', 17, 2, S])
  must(state, work({ kind: 'store' }))
  assert.deepEqual([page().coming, page().can.store], [true, { code: 'impossible' }])
  while (page().coming) pass(state, 1)
  assert.deepEqual(page().crates.map((spot) => spot?.product ?? null), ['fresh-milk', 'fresh-milk', null, null, 'flour', 'salt'])
  assert.deepEqual(page().can.store, needsCold)
  // con quello giusto il latte entra, e per ciò che resta manca solo il posto
  put(state, ['cold-storage-rack', 15, 5, S])
  assert.deepEqual(page().can.store, null)
  must(state, work({ kind: 'store' }))
  while (page().coming) pass(state, 1)
  assert.deepEqual(page().can, { store: { code: 'takeBack.noRoom', units: 7 + 20 } })
})

test('la scheda del camion: che cosa consegna, che cosa è rimasto a bordo, e quando se n’è andato non c’è più (SC-59, ME-35)', () => {
  const state = newShop(), page = () => readPage(state, { page: 'truck' }) as TruckPage | null
  assert.equal(page(), null, 'è via')
  const { arrives } = onTheWay(state, 60, [['penne', 24]])
  onTheWay(state, 110, [['rice', 10]])
  advance(state, arrives - 13_100)
  assert.equal(page(), null, 'non è ancora partito')
  advance(state, arrives - 13_000)
  assert.deepEqual(still(page()), still(FAKE.truck.empty), 'sta arrivando: porta solo la consegna di quel viaggio')
  advance(state, arrives + 1_000)
  assert.deepEqual(still(page()), still(FAKE.truck.empty), 'l’ha appena portata')
  advance(state, arrives + 28_900)
  assert.equal(page()!.says.code, 'truck.brings', 'se ne sta andando')
  advance(state, arrives + 29_000)
  assert.equal(page(), null)
  // due ordini nello stesso minuto sono un viaggio solo, con un prodotto per riga
  const together = newShop(), both = () => read<TruckPage>(together, { page: 'truck' })
  onTheWay(together, 60, [['rice', 10], ['salt', 20]])
  advance(together, onTheWay(together, 60, [['rice', 20]]).arrives - 4_000)
  assert.deepEqual([both().says, both().goods], [{ code: 'truck.brings', crates: 4 }, [{ product: 'rice', units: 30, crates: 3, aboard: 0 }, { product: 'salt', units: 20, crates: 1, aboard: 0 }]])
  // allo scarico resta posto per tre colli: due di farina non scendono
  const held = newShop()
  for (const crate of [0, 1, 2]) toDock(held, crate, 'salt', 20)
  advance(held, onTheWay(held, 30, [['spaghetti', 40], ['flour', 36]]).arrives)
  assert.deepEqual(still(read(held, { page: 'truck' })), still(FAKE.truck.full))
  pass(held, 60)
  assert.deepEqual(still(read(held, { page: 'truck' })), still(FAKE.truck.full), 'finché non c’è posto resta lì')
})

const productPage = (state: State, of: CatalogId): ProductPage => read<ProductPage>(state, { page: 'product', of })

test('ME-09: la scheda di un prodotto dice dov’è ogni pezzo, e quando arrivano quelli in viaggio: le 48 bottiglie di ME-E4 (SC-84)', () => {
  const state = newShop(), page = () => productPage(state, 'fresh-milk')
  pass(state, 3 * 60)
  const fridge = put(state, ['fridge-double-door', 4, 2, S]), rack = put(state, ['cold-storage-rack', 15, 2, S])
  toShelf(state, rack, 2, 'fresh-milk', 8)
  toShelf(state, fridge, 1, 'fresh-milk', 8)
  toShelf(state, fridge, 2, 'fresh-milk', 8)
  label(state, fridge, 3, 'fresh-milk')
  buyFrom(state, fridge, 2, 'fresh-milk', 6)
  onTheWay(state, 40, [['fresh-milk', 24], ['butter', 20]])
  // finché non ha pagato le ha con sé: si leggono anche quelle (ME-10)
  assert.deepEqual([page().withCustomers, page().soldToday, page().displayed], [6, 0, 10])
  payAll(state)
  /** L'esempio è del giorno 3, e il suo frigo ha un altro codice. */
  const alike = (one: ProductPage): unknown => ({
    ...one, at: 0, coming: one.coming.map(({ units, arrives }) => ({ units, arrives: arrives - one.at })), shelves: one.shelves.map((shelf) => ({ ...shelf, furniture: { ...shelf.furniture, id: 0 } })),
  })
  // i pezzi dei giorni prima qui non ci sono: l’esempio comincia al terzo giorno
  assert.deepEqual(alike(page()), alike({ ...FAKE.product.full, soldInWeek: 0, reserve: { ...FAKE.product.full.reserve, days: null, income: 0 } }))
  assert.deepEqual(page().shelves.map(({ furniture: { id } }) => id), [fridge, fridge, fridge])
  // di un prodotto mai comprato si apre lo stesso: da qui lo si ordina
  assert.deepEqual(still(productPage(state, 'polenta')), still(FAKE.product.empty))
  // `apples` arrivano con la fase 2: finché non si possono comprare non hanno una scheda
  for (const nothing of ['nessuno', 'fridge-double-door', 'apples', fridge, undefined]) assert.equal(readPage(state, { page: 'product', of: nothing }), null)
})

test('SC-84: «venduti negli ultimi sette giorni» sono quelli dei sette giorni finiti prima di oggi, all’inizio di quelli che ci sono', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S]), second = put(state, ['wall-shelf-small', 8, 2, S])
  const sold = () => [productPage(state, 'rice').soldToday, productPage(state, 'rice').soldInWeek]
  toShelf(state, shelf, 1, 'rice', 30)
  toShelf(state, second, 1, 'salt', 10)
  const buy = (units: number): void => { buyFrom(state, shelf, 1, 'rice', units); payAll(state) }
  buy(2)
  buyFrom(state, second, 1, 'salt', 4)
  payAll(state)
  // un ordine è una riga del registro anche lui, con i suoi pezzi: ma quelli si comprano
  must(state, { do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 })
  assert.deepEqual(sold(), [2, 0], 'oggi non è ancora finito')
  const left = 24 * 60 - (state.now / 1_000)
  pass(state, left)
  assert.deepEqual(sold(), [0, 2])
  buy(3)
  buy(1)
  assert.deepEqual(sold(), [4, 2])
  // all'inizio del giorno 9 il primo ne è uscito, e del 10 anche il secondo
  const seen: unknown[] = []
  for (let day = 3; day <= 10; day++) { pass(state, 24 * 60 - (state.now % 1_440_000) / 1_000); seen.push([day, ...sold()]) }
  assert.deepEqual(seen, [[3, 0, 6], [4, 0, 6], [5, 0, 6], [6, 0, 6], [7, 0, 6], [8, 0, 6], [9, 0, 4], [10, 0, 0]])
  assert.equal(productPage(state, 'salt').soldInWeek, 0)
})

test('ME-09: «venduti oggi» sono quelli del giorno, e a mezzanotte si ricomincia da zero (PA-50)', () => {
  const state = newShop(), shelf = put(state, ['wall-shelf-small', 4, 2, S]), sold = () => [productPage(state, 'rice').soldToday, state.history.goods.find(({ product }) => product === 'rice')!.sold]
  const buy = (units: number): void => { buyFrom(state, shelf, 1, 'rice', units); payAll(state) }
  toShelf(state, shelf, 1, 'rice', 30)
  buy(2)
  pass(state, 60)
  buy(3)
  assert.deepEqual(sold(), [5, 5])
  pass(state, 16 * 60 - 1)
  assert.deepEqual([state.now, ...sold()], [1_439_000, 5, 5], 'le 23:59')
  buy(1)
  assert.deepEqual(sold(), [6, 6])
  pass(state, 1)
  assert.deepEqual(sold(), [0, 6], 'le 00:00 sono già il giorno dopo')
  buy(4)
  pass(state, 24 * 60 - 1)
  assert.deepEqual(sold(), [4, 10])
  pass(state, 1)
  assert.deepEqual(sold(), [0, 10])
})

test('ME-10: si contano anche i pezzi in mano e quelli con i clienti; una consegna ferma sul camion è ancora in viaggio (ME-35)', () => {
  const state = newShop(), page = () => productPage(state, 'rice'), shelf = put(state, ['wall-shelf-small', 4, 2, S])
  toShelf(state, shelf, 1, 'rice', 12)
  buyFrom(state, shelf, 1, 'rice', 2)
  toHand(state, 'rice', 7)
  const places = () => { const { dock, stockroom, displayed, carried, withCustomers } = page(); return [dock, stockroom, displayed, carried, withCustomers] }
  assert.deepEqual([...places(), page().coming], [0, 0, 10, 7, 2, []])
  // cinque posti dello scarico sono pieni: del primo ordine scende un collo e due restano a bordo, il secondo è ancora per strada
  for (const crate of [0, 1, 2, 3, 4]) toDock(state, crate, 'salt', 20)
  const late = onTheWay(state, 200, [['rice', 10], ['penne', 24]]).arrives, soon = onTheWay(state, 60, [['flour', 12], ['rice', 30]]).arrives
  assert.deepEqual(page().coming, [{ units: 30, arrives: soon }, { units: 10, arrives: late }], 'dalla prima che arriva')
  advance(state, soon + 5_000)
  const aboard = state.deliveries.find(({ arrives }) => arrives === soon)!.goods.find(({ product }) => product === 'rice')!.units
  assert.ok(aboard > 0 && page().at > soon)
  assert.deepEqual([page().coming, page().dock], [[{ units: aboard, arrives: soon }, { units: 10, arrives: late }], 30 - aboard])
})

test('la scheda di un prodotto ha i suoi ripiani in sala: anche quelli in cui resta solo la merce, o solo il cartellino (SC-84, ME-49, ME-50)', () => {
  const state = newShop(), page = (of: CatalogId = 'rice') => productPage(state, of)
  const seen = (of?: CatalogId) => page(of).shelves.map(({ furniture: { id, model, number }, shelf, units, holds, assigned }) => [id, model, number, shelf, units, holds, assigned])
  assert.deepEqual([seen(), page().can.restock], [[], { code: 'impossible' }], 'senza un ripiano il pulsante non c’è')
  const gondola = put(state, ['gondola-small', 5, 6, S]), small = put(state, ['wall-shelf-small', 4, 2, S]), other = put(state, ['wall-shelf-small', 5, 2, S])
  put(state, ['wall-shelf-small', 7, 2, S])
  // i moduli del magazzino non sono ripiani in sala, e un arredo da montare non ne ha ancora
  const rack = put(state, ['storage-rack-small', 15, 2, S])
  assignFirst(state, rack, 'rice')
  put(state, ['wall-shelf-large', 8, 2, S], 'parcel')
  assignFirst(state, gondola, 'penne', 'rice')
  toShelf(state, small, 1, 'rice', 30)
  toShelf(state, other, 1, 'rice', 4)
  assert.deepEqual(seen(), [[gondola, 'gondola-small', 1, 2, 0, 35, true], [small, 'wall-shelf-small', 1, 1, 30, 30, true], [other, 'wall-shelf-small', 2, 1, 4, 30, true]])
  // il cartellino passa agli spaghetti: i pezzi di riso si vendono ancora, ma non se ne portano altri
  must(state, assign(other, [1], 'spaghetti'))
  must(state, assign(small, [1], null))
  assert.deepEqual(seen().slice(1), [[small, 'wall-shelf-small', 1, 1, 30, 30, false], [other, 'wall-shelf-small', 2, 1, 4, 30, false]])
  assert.deepEqual(seen('spaghetti'), [[other, 'wall-shelf-small', 2, 1, 0, 30, true]], 'di suoi non ce n’è ancora nessuno')
  assert.equal(page().displayed, 34)
  assert.deepEqual(seen('salt'), [])
})

test('ME-53: «Rifornisci tutti» della scheda risponde come il comando (SC-10)', () => {
  const state = newShop(), can = (of: CatalogId) => productPage(state, of).can.restock, first = put(state, ['wall-shelf-small', 4, 2, S])
  assignFirst(state, first, 'rice')
  const same = (of: CatalogId, why: unknown): void => {
    assert.deepEqual(can(of), why, of)
    const copy = structuredClone(state), reply = order(copy, restockProduct(of))
    assert.deepEqual(reply.ok ? null : reply.why, why, `il comando, di ${of}`)
  }
  same('rice', { code: 'restock.nothing', product: 'rice' })
  same('penne', { code: 'impossible' })
  const { arrives } = onTheWay(state, 60, [['rice', 10]])
  same('rice', { code: 'restock.nothing', product: 'rice', arrives })
  toDock(state, 0, 'rice', 10)
  same('rice', null)
  toShelf(state, first, 1, 'rice', 30)
  same('rice', { code: 'restock.full' })
})

test('ME-111: anche le buste di carta hanno la loro scheda, con le casse al posto dei ripiani e senza venduti (SC-84, ME-112)', () => {
  const state = newShop(), page = () => productPage(state, 'paper-bags')
  const till = put(state, ['checkout-compact', 9, 9, E]), second = put(state, ['checkout-compact', 9, 7, E])
  put(state, ['checkout-compact', 9, 5, E], 'parcel')
  toShelf(state, second, 1, 'paper-bags', 480)
  toShelf(state, put(state, ['storage-rack-small', 15, 2, S]), 1, 'paper-bags', 200)
  const named = (id: Id, number: number) => ({ id, model: 'checkout-compact', number })
  assert.deepEqual(page().shelves, [
    { furniture: named(till, 1), shelf: 1, units: 0, holds: 500, assigned: true }, { furniture: named(second, 2), shelf: 1, units: 480, holds: 500, assigned: true },
  ])
  const { soldToday, soldInWeek, displayed, stockroom, can } = page()
  assert.deepEqual([soldToday, soldInWeek, displayed, stockroom, can.restock], [null, null, 480, 200, null])
})

test('una pagina guarda e basta: aprirle tutte non cambia niente', () => {
  const state = newShop()
  put(state, ['storage-rack-small', 15, 2, S])
  toHand(state, 'rice', 3)
  assert.equal(ownerOf(state).goods.length, 1)
  advance(state, onTheWay(state, 30, [['rice', 100], ['flour', 120]]).arrives - 3_000)
  const before = structuredClone(state)
  for (const page of ['order', 'orders', 'stockroom', 'dock', 'truck']) read(state, { page })
  productPage(state, 'rice')
  cartOf(state, ['rice', 40], ['flour', 3])
  assert.deepEqual(state, before)
})
