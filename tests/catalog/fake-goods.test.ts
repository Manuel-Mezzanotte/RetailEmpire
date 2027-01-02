// La merce nel negozio finto (docs/TECNICA.md, 11): il carrello, il camion, lo scarico, il magazzino, le schede. I nomi delle prove non
// hanno codici di regole: quelle vere sono di altri. I conti sono riscritti a mano, con i prezzi del catalogo.
import assert from 'node:assert/strict'
import test from 'node:test'
import { PRODUCTS, SUPPLIES, TRUCK_STAY, TRUCK_WAY } from '@/catalog'
import type { Slot } from '@/shared/basics'
import type { OrderLine } from '@/shared/commands'
import { ACTION, TRUCK } from '@/shared/frame'
import type { AssignPage } from '@/shared/pages/assign'
import type { CartPage } from '@/shared/pages/cart'
import type { DockPage } from '@/shared/pages/dock'
import type { FurniturePage } from '@/shared/pages/furniture'
import type { OrderPage } from '@/shared/pages/order'
import type { OrdersPage } from '@/shared/pages/orders'
import type { ProductPage } from '@/shared/pages/product'
import type { SalePage } from '@/shared/pages/sale'
import type { StockroomPage } from '@/shared/pages/stockroom'
import type { TruckPage } from '@/shared/pages/truck'
import { readPage, type FakeShop } from '@/stand-in/rules'
import { DAY, HIDDEN, HOUR, MINUTE, ask, does, idAt, newShop, noticeOf, parcelAt, run, runUntil, untilIdle, works } from './fake-shop'

/** Quanto ci mette il camion a entrare e a uscire. */
const [COMES, GOES] = [TRUCK_WAY.comes, TRUCK_WAY.goes].map((way) => way.reduce((sum, { lasts }) => sum + lasts, 0))
const FRIDGE: Slot = 8, SPAGHETTI: Slot = 14, SPAGHETTI_MODULE: Slot = 21, FREE_RACK: Slot = 25
const cart = (shop: FakeShop, lines: readonly OrderLine[]): CartPage => ask<CartPage>(shop, 'cart', { cart: lines })
/** Paga un carrello al prezzo che c'è scritto. */
const order = (shop: FakeShop, lines: readonly OrderLine[]): number => does(shop, { do: 'goods.order', lines, cost: cart(shop, lines).total })
const PASTA_AND_MILK: readonly OrderLine[] = [{ product: 'spaghetti', crates: 2 }, { product: 'butter', crates: 1 }, { product: 'fresh-milk', crates: 2 }]

test('TECNICA 11: il carrello conta la merce, il trasporto, dove andrà e a che ora arriva', () => {
  const shop = newShop(), { at, lines, ...page } = cart(shop, PASTA_AND_MILK)
  // 40 pacchi a 1 €, 20 burri a 1,65 €, 48 bottiglie a 60 centesimi; il viaggio costa 1,50 € più 50 centesimi a collo
  assert.deepEqual(lines, [
    { product: 'spaghetti', crates: 2, units: 40, cost: 4_000 }, { product: 'butter', crates: 1, units: 20, cost: 3_300 }, { product: 'fresh-milk', crates: 2, units: 48, cost: 2_880 },
  ])
  assert.deepEqual(page, {
    page: 'cart', crates: 5, units: 108, goods: 10_180, transport: 400, total: 10_580, after: 245_000 - 10_580, arrivals: [{ at: at + 30 * MINUTE, crates: 5 }],
    // gli spaghetti hanno ancora 40 posti nel loro modulo; al fresco nel retro non c'è niente
    stockroom: 2, dock: 3, smaller: null, lacking: [], withoutBags: false, short: null, can: { pay: null },
  })
  assert.deepEqual([cart(shop, []).total, cart(shop, []).arrivals, cart(shop, []).can.pay], [0, [], HIDDEN])
})

test('TECNICA 11: un carrello troppo grande dice quanti colli non ci stanno, e propone quello più piccolo, nell’ordine in cui sono entrati', () => {
  const shop = newShop(), milk = cart(shop, [{ product: 'fresh-milk', crates: 5 }, { product: 'butter', crates: 3 }])
  // sei posti allo scarico: cinque di latte e uno di burro
  assert.deepEqual(milk.can.pay, { code: 'order.noRoom', crates: 2, fits: 6 })
  assert.deepEqual([milk.smaller, milk.stockroom, milk.dock], [[{ product: 'fresh-milk', crates: 5 }, { product: 'butter', crates: 1 }], 0, 6])
  assert.deepEqual(shop.apply({ do: 'goods.order', lines: [{ product: 'fresh-milk', crates: 7 }], cost: milk.total }), { ok: false, why: { code: 'order.noRoom', crates: 1, fits: 6 } })
  // chi non trova posto si salta, e quello dopo ci sta: i pudding riempiono lo scarico, il sale entra nel suo modulo
  assert.deepEqual(cart(shop, [{ product: 'pudding', crates: 7 }, { product: 'salt', crates: 1 }]).smaller, [{ product: 'pudding', crates: 6 }, { product: 'salt', crates: 1 }])
  // un collo che entrerebbe solo in parte resta fuori: nel suo modulo ci sono dieci posti, e altri non ce ne sono
  const tight = newShop()
  tight.dock.fill({ product: 'pudding', units: 20 })
  for (const [slot, shelf] of [[24, 2], [25, 1], [25, 2]] as const) tight.setShelf({ slot, shelf }, { product: 'couscous', units: 1 })
  tight.setShelf({ slot: SPAGHETTI_MODULE, shelf: 1 }, { product: 'spaghetti', units: 90 })
  const { can, smaller, stockroom, dock } = cart(tight, [{ product: 'spaghetti', crates: 1 }])
  assert.deepEqual([can.pay, smaller, stockroom, dock], [{ code: 'order.noRoom', crates: 1, fits: 0 }, [], 0, 0])
  // se mancano sia il posto sia i soldi si comincia dal posto
  assert.equal(cart(Object.assign(newShop(), { balance: 100 }), [{ product: 'pudding', crates: 7 }]).can.pay?.code, 'order.noRoom')
  // e la merce già in viaggio il posto ce l'ha
  order(shop, [{ product: 'fresh-milk', crates: 4 }])
  assert.deepEqual(cart(shop, [{ product: 'yogurt', crates: 3 }]).can.pay, { code: 'order.noRoom', crates: 1, fits: 2 })
})

test('TECNICA 11: il carrello dice quanto manca, che cosa non si potrebbe esporre, e che non c’è nemmeno una busta', () => {
  const shop = newShop(), lines = [{ product: 'fresh-milk', crates: 1 }, { product: 'rice', crates: 1 }]
  assert.deepEqual([cart(shop, lines).lacking, cart(shop, lines).withoutBags], [[], false])
  shop.balance = 3_000
  // 14,40 € di latte e 20 € di riso, più 2,50 €
  assert.deepEqual([cart(shop, lines).after, cart(shop, lines).can.pay], [null, { code: 'money.short', missing: 690 }])
  for (const slot of [8, 9]) shop.pieces.delete(slot)
  assert.deepEqual(cart(shop, lines).lacking, [{ product: 'fresh-milk', category: 'refrigeration' }])
  // nel retro ci starebbe, ma di lì non si vende
  shop.piece(FREE_RACK).look = { ...shop.piece(FREE_RACK).look, model: 'cold-storage-rack' }
  assert.equal(cart(shop, lines).lacking.length, 1)
  for (const slot of [0, 1]) shop.piece(slot).look = { ...shop.piece(slot).look, shelves: [{ product: 'paper-bags', units: 0 }] }
  const bags = [{ product: 'paper-bags', crates: 1 }]
  assert.deepEqual([cart(shop, lines).withoutBags, cart(shop, bags).withoutBags, cart(shop, []).withoutBags, cart(shop, bags).lacking], [true, false, false, []])
  // se il posto non basta per tutto, un loro collo si toglie per ultimo (ME-32)
  assert.deepEqual(cart(shop, [{ product: 'pudding', crates: 60 }, ...bags]).smaller?.at(-1), bags[0])
  // le buste stanno alla cassa: senza nemmeno una non saprebbero dove andare
  for (const slot of [0, 1]) shop.pieces.delete(slot)
  assert.deepEqual(cart(shop, bags).lacking, [{ product: 'paper-bags', category: 'checkouts' }])
})

test('TECNICA 11: ciò che non è un ordine non ha un carrello, e non si paga', () => {
  const shop = newShop(), twice = [{ product: 'rice', crates: 1 }, { product: 'rice', crates: 2 }]
  for (const lines of [twice, [{ product: 'rice', crates: 0 }], [{ product: 'rice', crates: 1.5 }]]) {
    assert.equal(readPage(shop, { page: 'cart', cart: lines }), null)
    assert.deepEqual(shop.apply({ do: 'goods.order', lines, cost: 0 }), { ok: false, why: HIDDEN })
  }
})

test('TECNICA 11: un ordine si paga al prezzo che si è letto; poi si vede in viaggio, in «Ordina» e in magazzino', () => {
  const shop = newShop(), { total } = cart(shop, PASTA_AND_MILK), before = shop.balance
  assert.deepEqual(shop.apply({ do: 'goods.order', lines: PASTA_AND_MILK, cost: total - 1 }), { ok: false, why: { code: 'cost.changed', now: total } })
  assert.equal(shop.balance, before)
  const id = order(shop, PASTA_AND_MILK), item = (product: string) => ask<OrderPage>(shop, 'order').items.find((one) => one.product === product)
  assert.equal(shop.balance, before - total)
  assert.deepEqual(ask<OrdersPage>(shop, 'orders').deliveries, [{
    order: id, arrives: shop.now + 30 * MINUTE, left: 30 * MINUTE,
    goods: [{ product: 'spaghetti', units: 40, crates: 2 }, { product: 'butter', units: 20, crates: 1 }, { product: 'fresh-milk', units: 48, crates: 2 }],
  }])
  // 27 + 30 + 35 sui ripiani e 60 nel retro
  assert.deepEqual(item('spaghetti'), { product: 'spaghetti', group: 'dept-pantry', crate: 20, cost: 2_000, have: 152, coming: 40, stock: { have: 100, min: 20, max: 80, space: 100, module: true, crates: 0 } })
  assert.equal(ask<OrderPage>(shop, 'order').sent, 1)
  const { room, goods } = ask<StockroomPage>(shop, 'stockroom')
  assert.deepEqual(goods.filter(({ coming }) => coming).map(({ stock, ...one }) => { assert.equal(stock?.crates, 0); return one }), [
    { product: 'spaghetti', stockroom: 60, dock: 0, coming: 40 }, { product: 'fresh-milk', stockroom: 0, dock: 0, coming: 48 }, { product: 'butter', stockroom: 0, dock: 0, coming: 20 },
  ])
  // dieci moduli da 10.000, e il posto della merce in viaggio è già preso: 6.000 + 7.200 + 4.000 + 3.600 + 3.600 + 1.800 + 4.800, più 4.000
  assert.deepEqual(room, { space: 100_000, free: 65_000 })
})

test('TECNICA 11: in magazzino si legge anche ciò che ha solo un modulo vuoto; uno scaffale conta da quando è montato', () => {
  const shop = newShop(), page = (): StockroomPage => ask<StockroomPage>(shop, 'stockroom')
  shop.setShelf({ slot: 24, shelf: 1 }, { product: 'salt', units: 0 })
  assert.deepEqual(page().goods.find(({ product }) => product === 'salt'), { product: 'salt', stockroom: 0, dock: 0, coming: 0, stock: { have: 0, min: 25, max: 100, space: 125, module: true, crates: 5 } })
  shop.setShelf({ slot: 24, shelf: 1 }, { product: 'salt', units: 0, label: null })
  assert.equal(page().goods.find(({ product }) => product === 'salt'), undefined)
  assert.equal(page().racks.length, 5)
  parcelAt(shop, 'storage-rack-small')
  assert.deepEqual([page().racks.length, page().room.space], [5, 100_000])
})

test('TECNICA 11: «Ordina» si può vedere com’è alla fine, con tutto il catalogo e i materiali in fondo', () => {
  const shop = newShop(), { items } = readPage(shop, { page: 'order' }, 'later') as OrderPage
  assert.equal(items.length, PRODUCTS.length + SUPPLIES.length)
  assert.deepEqual([items[0].product, items.at(-1)?.group], ['spaghetti', 'supplies'])
  assert.equal(ask<OrderPage>(shop, 'order').items.length, 65)
})

test('TECNICA 11: il camion arriva con l’ordine, puntuale; la merce scende da sola, prima nei moduli e poi allo scarico', () => {
  const shop = newShop(), truck = (): TruckPage | null => readPage(shop, { page: 'truck' }) as TruckPage | null
  shop.advance(shop.now + 300)
  order(shop, PASTA_AND_MILK)
  // ordinato dopo tre decimi, arriva a un minuto intero
  const arrives = 2 * DAY + 10 * HOUR + 31 * MINUTE
  assert.equal(shop.deliveries[0].arrives, arrives)
  assert.equal(truck(), null)
  const coming = runUntil(shop, 'il camion entra', () => truck() !== null, 30)
  assert.equal(shop.now, arrives - COMES)
  assert.ok(coming.segments.some(({ who }) => who === TRUCK))
  assert.deepEqual(truck()?.says, { code: 'truck.brings', crates: 5 })
  const { changes } = runUntil(shop, 'la merce scende', () => shop.dock.some((crate) => crate !== null), COMES / MINUTE)
  assert.equal(shop.now, arrives)
  assert.ok(changes.some((change) => change.is === 'shelf' && change.furniture === SPAGHETTI_MODULE && change.units === 100 && change.by === undefined))
  assert.deepEqual(shop.dock, [{ product: 'butter', units: 20 }, { product: 'fresh-milk', units: 24 }, { product: 'fresh-milk', units: 24 }, null, null, null])
  assert.deepEqual([shop.deliveries, ask<DockPage>(shop, 'dock').says, ask<OrdersPage>(shop, 'orders').deliveries], [[], { code: 'dock.crates', crates: 3 }, []])
  // resta un po', esce, e la sua scheda si chiude
  runUntil(shop, 'il camion se ne va', () => truck() === null, (TRUCK_STAY + GOES) / MINUTE + 1)
  assert.ok(Math.abs(shop.now - arrives - TRUCK_STAY - GOES) <= 100)
})

test('TECNICA 11: il camion che viene da sé dice che cosa ha portato finché resta lì, anche dopo aver scaricato', () => {
  const shop = newShop(), truck = (): TruckPage | null => readPage(shop, { page: 'truck' }) as TruckPage | null
  runUntil(shop, 'il camion entra', () => truck() !== null, 30)
  const brings = truck()?.goods ?? []
  assert.ok(brings.length > 0 && brings.every(({ units, crates }) => units > 0 && crates > 0), JSON.stringify(brings))
  runUntil(shop, 'la merce scende', () => shop.dock.some((crate) => crate !== null), COMES / MINUTE + 1)
  assert.deepEqual(truck()?.goods, brings)
})

test('TECNICA 11: ogni ordine arriva alla sua ora; un collo diviso fra un modulo e lo scarico conta allo scarico', () => {
  const shop = newShop(), sent = (): number[] => ask<OrdersPage>(shop, 'orders').deliveries.map(({ order: id }) => id)
  // nel modulo degli spaghetti ce ne stanno ancora trenta, e altri moduli liberi non ce ne sono
  shop.setShelf({ slot: SPAGHETTI_MODULE, shelf: 1 }, { product: 'spaghetti', units: 70 })
  for (const [slot, shelf] of [[24, 2], [25, 1], [25, 2]] as const) shop.setShelf({ slot, shelf }, { product: 'couscous', units: 1 })
  const { stockroom, dock } = cart(shop, [{ product: 'spaghetti', crates: 3 }])
  assert.deepEqual([stockroom, dock], [1, 2])
  const first = order(shop, [{ product: 'spaghetti', crates: 3 }])
  run(shop, 5)
  const second = order(shop, [{ product: 'butter', crates: 1 }])
  assert.deepEqual(sent(), [first, second])
  run(shop, 26)
  assert.deepEqual(sent(), [second])
  assert.deepEqual(shop.dock.slice(0, 3), [{ product: 'spaghetti', units: 20 }, { product: 'spaghetti', units: 10 }, null])
  assert.deepEqual(noticeOf(shop, 'delivery.arrived')?.data, { crates: 3, stockroom: 1, dock: 2 })
  run(shop, 5)
  assert.deepEqual([sent(), shop.dock[2]], [[], { product: 'butter', units: 20 }])
})

test('TECNICA 11: se allo scarico non c’è posto il resto aspetta sul camion, e scende appena si libera', () => {
  const shop = newShop(), truck = (): TruckPage => ask<TruckPage>(shop, 'truck')
  order(shop, [{ product: 'butter', crates: 2 }])
  // intanto lo scarico si è riempito
  for (const place of [0, 1, 2, 3, 4]) shop.dock[place] = { product: 'pudding', units: 20 }
  run(shop, 31)
  assert.deepEqual([truck().says, truck().goods], [{ code: 'truck.holding', crates: 1 }, [{ product: 'butter', units: 40, crates: 2, aboard: 20 }]])
  assert.deepEqual([ask<DockPage>(shop, 'dock').says, ask<OrdersPage>(shop, 'orders').deliveries[0].left], [{ code: 'dock.holding', crates: 1 }, 0])
  assert.equal(ask<ProductPage>(shop, 'product', { of: 'butter' }).coming[0].units, 20)
  // non se ne va finché ha qualcosa a bordo
  run(shop, 60)
  assert.equal(truck().says.code, 'truck.holding')
  shop.dock[2] = null
  run(shop, 0.2)
  assert.deepEqual([shop.dock[2], shop.deliveries, truck().goods[0].aboard], [{ product: 'butter', units: 20 }, [], 0])
  runUntil(shop, 'il camion se ne va', () => readPage(shop, { page: 'truck' }) === null, (TRUCK_STAY + GOES) / MINUTE + 1)
})

test('formati.md, 4: i colli a bordo si dicono quando il camion parte per venire qui e dopo ogni scarico; chi arriva dopo li trova nello stato completo', () => {
  const shop = newShop(), start = shop.now, butter = { product: 'butter', units: 20 }, told: { at: number; crates: readonly unknown[] }[] = []
  const go = (minutes: number): void => {
    for (const change of run(shop, minutes).changes) if (change.is === 'cargo') told.push({ at: Math.round((change.at - start) / MINUTE), crates: change.crates })
    assert.deepEqual(shop.snapshot().cargo, told.at(-1)?.crates ?? [])
  }
  order(shop, [{ product: 'butter', crates: 2 }])
  for (const place of [0, 1, 2, 3, 4]) shop.dock[place] = { product: 'pudding', units: 20 }
  go(16)
  assert.deepEqual(told, [], 'finché è via non c’è niente da dire')
  go(24)
  assert.deepEqual(told, [{ at: 17, crates: [butter, butter] }, { at: 30, crates: [butter] }])
  shop.dock[2] = null
  go(0.2)
  assert.deepEqual(told.slice(2), [{ at: 40, crates: [] }])
})

test('TECNICA 11: la scheda di un prodotto dice dov’è ogni pezzo, e quanti se ne sono venduti oggi', () => {
  const shop = newShop(), product = (of: string): ProductPage => ask<ProductPage>(shop, 'product', { of })
  const { shelves, ...spaghetti } = product('spaghetti')
  assert.deepEqual(spaghetti, {
    page: 'product', at: shop.now, product: 'spaghetti', coming: [], dock: 0, stockroom: 60, displayed: 92, soldToday: 0, soldInWeek: 0, carried: 0, withCustomers: 0,
    stock: { have: 60, min: 20, max: 80, space: 100, module: true, crates: 0 }, price: { cost: 100, advised: 140, price: 140 }, can: { order: null, restock: null },
    reserve: { worth: { shop: 92_00, back: 60_00 }, days: null, income: 0 },
  })
  assert.deepEqual(shelves.map(({ furniture: { model, number }, shelf, units, holds, assigned }) => [model, number, shelf, units, holds, assigned]), [
    ['wall-shelf-small', 8, 1, 27, 30, true], ['wall-shelf-small', 11, 1, 30, 30, true], ['gondola-small', 1, 1, 35, 35, true],
  ])
  // con un altro cartellino resta nell'elenco finché ha dei pezzi, ma non è più suo
  does(shop, { do: 'shelf.assign', furniture: idAt(shop, SPAGHETTI), shelves: [1], product: 'salt' })
  assert.deepEqual(product('spaghetti').shelves.map(({ assigned }) => assigned), [true, false, true])
  assert.deepEqual(product('salt').shelves.map(({ units, holds, assigned }) => [units, holds, assigned]), [[30, 37, true], [0, 37, true]])
  assert.deepEqual([product('polenta').can.restock, product('fresh-pasta').can.restock], [{ code: 'restock.nothing', product: 'polenta' }, { code: 'restock.nothing', product: 'fresh-pasta' }])
  // le buste non si vendono: non hanno un prezzo né un «oggi», e i loro ripiani sono le casse
  const bags = product('paper-bags')
  assert.deepEqual([bags.price, bags.soldInWeek, bags.soldToday, bags.displayed, bags.shelves.map(({ furniture: { model, number }, units, holds }) => [model, number, units, holds])], [null, null, null, 840, [['checkout-compact', 1, 340, 500], ['checkout-compact', 2, 500, 500]]])
  run(shop, 60)
  const { soldToday, withCustomers, displayed, carried, stockroom, dock } = product('fresh-milk')
  assert.ok((soldToday ?? 0) > 0)
  assert.equal(27 - (soldToday ?? 0), withCustomers + displayed + carried + stockroom + dock)
  assert.equal(readPage(shop, { page: 'product', of: 'bananas' }), null)
})

test('SC-61: in «Assegna prodotto» si legge quanta merce aspetta un ripiano, e l’ordine non cambia mai; il resto dice perché non ci sta', () => {
  const shop = newShop(), page = (slot: Slot, ...shelves: number[]): AssignPage => ask<AssignPage>(shop, 'assign', { of: idAt(shop, slot), shelves })
  const shelf = page(SPAGHETTI, 1)
  assert.deepEqual([shelf.label, shelf.can.free, shelf.choices.length, shelf.unfit.length, shelf.choices[0]], ['spaghetti', null, 54, 10, { product: 'spaghetti', waiting: 0, arriving: 0, holds: 30 }])
  assert.deepEqual(shelf.unfit[0], { product: 'fresh-milk', why: { code: 'shelf.needs', keeps: 'cold' } })
  // due porte del frigo insieme tengono il doppio, e se hanno cartellini diversi non se ne mostra nessuno
  assert.deepEqual([page(FRIDGE, 5, 6).label, page(FRIDGE, 1, 2).label, page(FRIDGE, 1, 2).choices.find(({ product }) => product === 'fresh-milk')?.holds], [null, 'fresh-milk', 16])
  // tolti i cartellini del sale, quello del retro aspetta un ripiano, e resta al suo posto nell'elenco
  const names = (): string[] => page(SPAGHETTI, 1).choices.map(({ product }) => product), before = names()
  does(shop, { do: 'shelf.assign', furniture: idAt(shop, 10), shelves: [1], product: 'vinegar' })
  assert.deepEqual([page(SPAGHETTI, 1).choices.find(({ waiting }) => waiting > 0), names()], [{ product: 'salt', waiting: 60, arriving: 0, holds: 37 }, before])
  // ordinandone ancora si legge anche ciò che sta arrivando; di riso no, che un ripiano ce l'ha
  order(shop, [{ product: 'salt', crates: 1 }, { product: 'rice', crates: 1 }])
  assert.deepEqual(page(SPAGHETTI, 1).choices.filter(({ waiting, arriving }) => waiting + arriving > 0), [{ product: 'salt', waiting: 60, arriving: 20, holds: 37 }])
  // un modulo guarda i moduli: di riso, farina, zucchero e gli altri ce n'è già uno; un cartellino nuovo gli va bene
  const free = page(FREE_RACK, 1)
  assert.deepEqual([free.label, free.can.free, free.choices.every(({ waiting }) => waiting === 0)], [null, HIDDEN, true])
  does(shop, { do: 'shelf.assign', furniture: idAt(shop, FREE_RACK), shelves: [1], product: 'vinegar' })
  assert.deepEqual(shop.piece(FREE_RACK).look.shelves[0], { product: 'vinegar', units: 0 })
  // un pacco non ha ancora ripiani da assegnare
  assert.equal(readPage(shop, { page: 'assign', of: parcelAt(shop, 'wall-shelf-small'), shelves: [1] }), null)
  // il ripiano di una cassa è delle sue buste: non si cambia e non si libera
  for (const product of ['salt', null]) assert.deepEqual(shop.apply({ do: 'shelf.assign', furniture: idAt(shop, 0), shelves: [1], product }), { ok: false, why: HIDDEN })
})

test('TECNICA 11: un modulo che serve alla merce in viaggio non cambia prodotto, e il suo scaffale non si vende', () => {
  const shop = newShop(), at = shop.now + 30 * MINUTE
  // lo scarico è pieno, e nei moduli di farina e zucchero i due colli di riso non entrano: restano il loro modulo e quelli liberi
  shop.dock.fill({ product: 'pudding', units: 20 })
  for (const [slot, shelf] of [[24, 2], [25, 1], [25, 2]] as const) shop.setShelf({ slot, shelf }, { product: 'couscous', units: 1 })
  order(shop, [{ product: 'rice', crates: 6 }])
  assert.deepEqual(shop.apply({ do: 'shelf.assign', furniture: idAt(shop, 22), shelves: [1], product: 'flour' }), { ok: false, why: { code: 'shelf.neededAt', at } })
  assert.deepEqual(ask<AssignPage>(shop, 'assign', { of: idAt(shop, 22), shelves: [1] }).unfit.find(({ product }) => product === 'flour')?.why, { code: 'shelf.neededAt', at })
  for (const one of [1, 2]) shop.setShelf({ slot: 22, shelf: one }, { product: one === 1 ? 'rice' : 'flour', units: 0 })
  assert.deepEqual(ask<SalePage>(shop, 'sale', { of: idAt(shop, 22) }).can.sell, { code: 'sell.neededAt', at })
})

test('TECNICA 11: vendendo un arredo la merce va nel retro da sola, e tornano i soldi scritti', () => {
  const shop = newShop(), id = idAt(shop, SPAGHETTI), page = ask<SalePage>(shop, 'sale', { of: id }), before = shop.balance
  assert.deepEqual(page, {
    page: 'sale', at: shop.now, id, model: 'wall-shelf-small', number: 11, value: 4_500, percent: 30,
    goods: [{ product: 'spaghetti', stockroom: 30, dock: 0 }], withoutShelf: [], last: null, can: { sell: null },
  })
  assert.deepEqual(shop.apply({ do: 'furniture.sell', furniture: id, value: 5_000 }), { ok: false, why: { code: 'cost.changed', now: 4_500 } })
  does(shop, { do: 'furniture.sell', furniture: id, value: 4_500 })
  const { changes } = shop.takeFrame()
  assert.deepEqual([shop.balance, shop.byId(id), shop.piece(SPAGHETTI_MODULE).look.shelves[0].units], [before + 4_500, undefined, 90])
  assert.deepEqual(changes.filter(({ is }) => is === 'furniture').map((change) => change.is === 'furniture' && [change.slot, change.now]), [[SPAGHETTI, null]])
  assert.deepEqual([readPage(shop, { page: 'furniture', of: id }), readPage(shop, { page: 'sale', of: id })], [null, null])
  assert.deepEqual(shop.apply({ do: 'furniture.sell', furniture: id, value: 4_500 }), { ok: false, why: { code: 'gone' } })
  // senza un posto per nemmeno un pezzo non si dice dove andrebbero
  const full = newShop()
  full.dock.fill({ product: 'pudding', units: 20 })
  for (const [slot, shelf] of [[24, 2], [25, 1], [25, 2]] as const) full.setShelf({ slot, shelf }, { product: 'couscous', units: 1 })
  full.setShelf({ slot: SPAGHETTI_MODULE, shelf: 1 }, { product: 'spaghetti', units: 100 })
  const { goods, can } = ask<SalePage>(full, 'sale', { of: idAt(full, SPAGHETTI) })
  assert.deepEqual([goods, can.sell, ask<DockPage>(full, 'dock').says], [[], { code: 'sell.noRoom', units: 30 }, { code: 'dock.full' }])
  // il frigo, invece, non ha dove mettere tutto: di freddo nel retro non c'è niente, e i prodotti sono quattro
  const fridge = ask<SalePage>(shop, 'sale', { of: idAt(shop, FRIDGE) })
  assert.deepEqual([fridge.value, fridge.last, fridge.withoutShelf], [37_500, null, ['fresh-milk', 'yogurt', 'butter', 'mozzarella', 'cream']])
  // 27 di latte, 34 di yogurt, 6 di mozzarella e 20 di panna: due, due, uno e un posto con 16 pezzi su 20
  assert.deepEqual(fridge.goods.map(({ product, dock }) => [product, dock]), [['fresh-milk', 27], ['yogurt', 34], ['mozzarella', 6], ['cream', 16]])
  assert.deepEqual(fridge.can.sell, { code: 'sell.noRoom', units: 4 })
})

test('TECNICA 11: una sagoma non si vende, l’ultima cassa nemmeno, e con la fila non si tocca', () => {
  const shop = newShop(), sell = (id: number) => ask<SalePage>(shop, 'sale', { of: id }).can.sell
  const ghost = does(shop, { do: 'furniture.buy', model: 'checkout-compact', place: { col: 56, row: 66, floor: 0, facing: 1 }, cost: 60_000 })
  assert.deepEqual([sell(ghost), ask<SalePage>(shop, 'sale', { of: ghost }).last], [{ code: 'sell.onTheWay' }, null])
  assert.deepEqual([sell(idAt(shop, 0)), sell(idAt(shop, 1))], [null, null])
  runUntil(shop, 'c’è una fila', () => shop.line.length > 0)
  assert.deepEqual([sell(idAt(shop, 0)), shop.apply({ do: 'furniture.move', furniture: idAt(shop, 0), place: shop.piece(0).look.place })], [{ code: 'use.queue' }, { ok: false, why: { code: 'use.queue' } }])
  does(shop, { do: 'furniture.sell', furniture: idAt(shop, 1), value: 18_000 })
  runUntil(shop, 'la fila finisce', () => shop.line.length === 0)
  const { last, withoutShelf } = ask<SalePage>(shop, 'sale', { of: idAt(shop, 0) })
  assert.deepEqual([sell(idAt(shop, 0)), last, withoutShelf], [{ code: 'sell.lastCheckout' }, 'checkout', []])
  // e i posti auto di partenza si toccano dalla fase 2
  const [parking] = [...shop.pieces.values()].filter(({ look }) => look.model === 'parking-space')
  assert.deepEqual(ask<FurniturePage>(shop, 'furniture', { of: parking.look.id }).can, { move: HIDDEN, sell: HIDDEN, replace: HIDDEN })
})

test('TECNICA 11: un arredo spostato va con la sua merce, e chi ci andava lo trova nel posto nuovo o cambia idea', () => {
  const shop = newShop(), place = { col: 61, row: 68, floor: 0, facing: 0 } as const
  works(shop, { kind: 'restock', furniture: idAt(shop, 15), shelves: [1] })
  runUntil(shop, 'ha il riso in mano', () => shop.person(0).goods.length > 0)
  // è già per strada
  run(shop, 1)
  does(shop, { do: 'furniture.move', furniture: idAt(shop, 15), place })
  assert.deepEqual([shop.piece(15).look.place, shop.piece(15).look.shelves], [place, [{ product: 'rice', units: 25 }]])
  const stocking = untilIdle(shop).segments.find(({ action }) => action === ACTION.stock)
  assert.equal(shop.piece(15).look.shelves[0].units, 30)
  // lo riempie da una casella accanto al posto nuovo
  assert.ok(stocking)
  assert.equal(Math.abs(Math.floor(stocking.fromX) + 1 - place.col) + Math.abs(Math.floor(stocking.fromZ) + 1 - place.row), 1)
})

test('TECNICA 11: un cliente non prende niente da un ripiano che intanto è stato spostato, venduto o dato a un altro prodotto', () => {
  /** Il primo cliente vuole sei bottiglie di latte dal frigo, poi un pacco di spaghetti dallo scaffale 8. */
  const first = (change: (shop: FakeShop) => void, after = 5) => {
    const shop = newShop()
    run(shop, after)
    change(shop)
    const { segments, changes } = run(shop, 20 - after), gestures = segments.filter(({ who, action }) => who === 1 && action === ACTION.take)
    // tutto ciò che ha avuto in mano
    const goods = new Set(changes.flatMap((change) => (change.is === 'hands' && change.who === 1 ? change.holds?.products ?? [] : [])))
    return { gestures: gestures.map(({ furniture, units }) => [furniture, units]), goods: [...goods], shop }
  }
  const still = first(() => {})
  assert.deepEqual([still.gestures, still.goods], [[[FRIDGE, 6], [11, 1]], ['fresh-milk', 'spaghetti']])
  const moved = first((shop) => does(shop, { do: 'furniture.move', furniture: idAt(shop, FRIDGE), place: { ...shop.piece(FRIDGE).look.place, row: shop.piece(FRIDGE).look.place.row + 9 } }))
  assert.deepEqual([moved.gestures, moved.goods], [[[11, 1]], ['spaghetti']])
  // sullo scaffale 8 adesso c'è il sale
  const other = first((shop) => shop.setShelf({ slot: 11, shelf: 1 }, { product: 'salt', units: 30, label: 'salt' }), 13)
  assert.deepEqual([other.gestures, other.goods, other.shop.piece(11).look.shelves[0]], [[], [], { product: 'salt', units: 30 }])
  // chiuso da un altro scaffale: non ci si arriva, e si passa oltre
  const walled = first((shop) => {
    const { spot: { stand } } = shop.shelves(1).find(({ slot }) => slot === 11)!, other = shop.piece(16)
    shop.change(other, { ...other.look, place: { ...stand, facing: 2 } })
  })
  assert.deepEqual([walled.gestures, walled.goods], [[[FRIDGE, 6]], ['fresh-milk']])
  // venduto mentre allunga la mano: resta senza, e il negozio va avanti
  const sold = first((shop) => shop.change(shop.piece(FRIDGE), null), 9)
  assert.deepEqual([sold.goods, sold.shop.pieces.has(FRIDGE)], [['spaghetti'], false])
})

test('TECNICA 11: una cassa senza buste lo dice nella scheda e con l’icona; ogni ripiano di un frigo ha il suo motivo', () => {
  const shop = newShop(), card = (slot: Slot): FurniturePage => ask<FurniturePage>(shop, 'furniture', { of: idAt(shop, slot) })
  shop.setShelf({ slot: 1, shelf: 1 }, { product: 'paper-bags', units: 0 })
  shop.advance(shop.now + 100)
  // anche se la cassa accanto ne ha
  assert.deepEqual([card(1).says, card(1).shelves[0].missing, card(0).says], [{ code: 'bags.missing' }, true, { code: 'nothing.missing' }])
  assert.deepEqual(shop.snapshot().furniture.filter(({ slot }) => slot < 2).map(({ icon, shelf }) => [icon, shelf]), [[null, undefined], ['empty', 1]])
  const reasons = card(FRIDGE).shelves.map(({ can }) => can.restock?.code)
  assert.deepEqual([reasons[0], reasons[3], reasons[7]], ['restock.full', 'restock.nothing', 'restock.nothing'])
  // il riso lo sta portando allo scaffale 12, non al 6
  works(shop, { kind: 'restock', furniture: idAt(shop, 15), shelves: [1] })
  assert.deepEqual([card(15).coming, card(7).coming], [true, false])
})

test('TECNICA 11: le casse si riforniscono come un ripiano: le buste si ordinano, arrivano allo scarico e si portano', () => {
  const shop = newShop(), card = (): FurniturePage => ask<FurniturePage>(shop, 'furniture', { of: idAt(shop, 0) })
  order(shop, [{ product: 'paper-bags', crates: 1 }])
  assert.deepEqual(card().shelves[0].can.restock, { code: 'restock.nothing', product: 'paper-bags', arrives: shop.now + 30 * MINUTE })
  // nel retro c'è un modulo libero, e le buste entrano lì
  run(shop, 31)
  assert.deepEqual(shop.piece(24).look.shelves[1], { product: 'paper-bags', units: 100, label: null })
  const { units } = card().shelves[0]
  works(shop, { kind: 'restock', furniture: idAt(shop, 0), shelves: [1] })
  untilIdle(shop)
  assert.ok(card().shelves[0].units >= units + 95 && card().shelves[0].units <= units + 100, `${units} → ${card().shelves[0].units}`)
  assert.deepEqual(shop.piece(24).look.shelves[1], { product: null, units: 0 })
})
