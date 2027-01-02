// Gli esempi delle pagine della merce e del lavoro (docs/tecnica/formati.md, 6): i numeri tornano con i documenti, con il catalogo e fra
// loro. I nomi delle prove non hanno codici di regole: le pagine vere, che le riempiono allo stesso modo, sono ancora da costruire.
import assert from 'node:assert/strict'
import test from 'node:test'
import { CARRIES, getFurniture, getGoods, getProduct } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import type { Can } from '@/shared/pages'
import type { CustomerPage } from '@/shared/pages/customer'
import type { ShelfCard } from '@/shared/pages/furniture'
import { FakeShop, MOMENTS, PAGES, readPage, type Examples } from '@/stand-in/rules'
import { format, sayCard, sayDoing, sayNotice, sayVisitor } from '@/text'
import { GAME } from './fake-wire'

const MINUTE = 1000, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const { order, cart, orders, stockroom, product, assign, sale, notices, dock, truck, owner, customer } = PAGES
/** Lo spazio che non va a capo si legge come uno normale. */
const plain = (text: string): string => text.replaceAll('\u00a0', ' ')
const euros = (cents: number): string => plain(format.it.fullMoney(cents))
/** Quanti pezzi ci stanno in tanto spazio, e quanti colli fanno, contando intero quello cominciato (ME-15, ME-59). */
const holds = (space: number, id: CatalogId): number => Math.floor(space / getGoods(id).size)
const crates = (id: CatalogId, units: number): number => Math.ceil(units / getGoods(id).crate)
const hidden = { code: 'impossible' }

test('formati.md, 6: con l’esempio acceso ogni pagina della merce e del lavoro dà il suo, pieno o vuoto', () => {
  const shop = new FakeShop(GAME)
  for (const page of ['order', 'cart', 'orders', 'stockroom', 'product', 'assign', 'sale', 'notices', 'dock', 'truck', 'owner', 'customer'] as const) {
    const { full, empty } = PAGES[page] as Examples
    assert.deepEqual((['full', 'empty'] as const).map((which) => readPage(shop, { page }, which)), [full, empty])
    assert.deepEqual([full.page, empty.page], [page, page])
  }
})

test('formati.md, 6: «Ordina» è la griglia disegnata in SC-77', () => {
  const seen = order.full.items.slice(0, 4).map(({ product: id, crate, have, coming, cost }) => [getProduct(id).name.it, `${crate} pz, ne hai ${have}${coming ? ` +${coming}` : ''}`, euros(cost)])
  assert.deepEqual(seen, [
    ['Spaghetti', '20 pz, ne hai 12', '20,00 €'], ['Penne', '24 pz, ne hai 0', '12,00 €'], ['Riso', '10 pz, ne hai 4 +10', '20,00 €'], ['Farina', '12 pz, ne hai 0', '6,60 €'],
  ])
  assert.deepEqual([order.full.at, order.full.sent, order.empty.sent], [8 * HOUR + 40 * MINUTE, 1, 0])
  // i sessantaquattro prodotti che oggi si comprano, un reparto dopo l'altro, e in fondo le buste; quando il negozio non ha niente l'elenco è lo stesso
  assert.deepEqual([...new Set(order.full.items.map(({ group }) => group))], ['dept-pantry', 'dept-canned-goods', 'dept-breakfast', 'dept-snacks', 'dept-drinks', 'dept-chilled', 'supplies'])
  assert.equal(new Set(order.full.items.map((item) => item.product)).size, 65)
  assert.deepEqual(order.full.items.at(-1), { product: 'paper-bags', group: 'supplies', crate: 100, cost: 500, have: 0, coming: 0 })
  assert.deepEqual(order.empty.items, order.full.items.map(({ product: id, group, crate, cost }) => ({ product: id, group, crate, cost, have: 0, coming: 0 })))
})

test('formati.md, 6: il carrello è quello di SC-77 e SC-78, e i conti tornano', () => {
  const { lines, goods, transport, total, after, arrivals, ...rest } = cart.full
  assert.deepEqual([euros(goods), euros(transport), euros(total), after === null ? null : euros(after)], ['32,00 €', '2,50 €', '34,50 €', '577,90 €'])
  assert.deepEqual([rest.crates, rest.units, rest.stockroom + rest.dock], [2, 44, 2])
  assert.deepEqual([rest.withoutBags, cart.empty.withoutBags], [true, false], 'di buste non ce n’è, nemmeno in viaggio (SC-201)')
  assert.equal(lines.reduce((sum, line) => sum + line.cost, 0), goods)
  for (const { product: id, crates: many, units } of lines) assert.equal(units, many * getProduct(id).crate)
  // due ore dopo le 08:40 (ME-26)
  assert.deepEqual(arrivals, [{ at: 10 * HOUR + 40 * MINUTE, crates: 2 }])
  assert.deepEqual([cart.empty.lines, cart.empty.total, cart.empty.can.pay], [[], 0, hidden])
})

test('formati.md, 6: gli ordini inviati sono quello di prima e il carrello appena pagato, con quanto manca a minuti interi', () => {
  const { at, deliveries } = orders.full
  assert.deepEqual(deliveries.map(({ arrives, left }) => [plain(format.it.hour(arrives)), plain(format.it.duration(left))]), [['11:10', '1 ora e 10 minuti'], ['12:00', '2 ore']])
  for (const { arrives, left, goods } of deliveries) {
    assert.equal(arrives - at, left)
    for (const { product: id, units, crates: many } of goods) assert.equal(many, crates(id, units))
  }
  assert.deepEqual(deliveries[1].goods.map((one) => [one.product, one.units]), cart.full.lines.map((line) => [line.product, line.units]))
  assert.deepEqual(orders.empty.deliveries, [])
})

/** I pezzi stanno sul ripiano, e i pulsanti dicono la verità: «Libera» c'è solo con un cartellino. */
function checkShelf(model: CatalogId, { product: id, units, holds: most, label, can }: ShelfCard): void {
  assert.equal(most, id ? holds(getFurniture(model).space, id) : 0)
  assert.ok(units <= most)
  assert.equal(can.free === null, label !== null)
}

test('formati.md, 6: in magazzino ciò che si legge per prodotto è ciò che c’è nei moduli, e il posto che resta conta la merce in viaggio', () => {
  const { room, racks, goods } = stockroom.full, inModules = new Map<CatalogId, number>()
  for (const { model, shelves } of racks) {
    assert.equal(shelves.length, getFurniture(model).shelves)
    for (const shelf of shelves) {
      checkShelf(model, shelf)
      if (shelf.product) inModules.set(shelf.product, (inModules.get(shelf.product) ?? 0) + shelf.units)
    }
  }
  for (const one of goods) assert.equal(one.stockroom, inModules.get(one.product) ?? 0, one.product)
  assert.equal(room.space, racks.reduce((sum, { model }) => sum + getFurniture(model).shelves * getFurniture(model).space, 0))
  // 100 spaghetti e 40 di riso, più i 10 in viaggio: di 200 posti ne restano 50. Latte e farina qui non possono entrare
  assert.equal(room.free, room.space - (100 + 40 + 10) * 100)
  assert.deepEqual(stockroom.empty, { page: 'stockroom', at: stockroom.empty.at, room: { free: 0, space: 0 }, worth: { shop: 0, back: 0 }, income: 0, goods: [], racks: [] })
  // quanto è costato ciò che c'è nel retro; il latte è ancora in viaggio (SO-32)
  assert.equal(stockroom.full.worth.back, goods.reduce((sum, { product, stockroom: inside, dock }) => sum + (inside + dock) * getGoods(product).cost, 0))
})

test('formati.md, 6: la scheda del latte ha le 48 bottiglie di ME-E4', () => {
  const { coming, stockroom: stored, displayed, soldToday, shelves, dock: atDock, carried, withCustomers } = product.full
  assert.deepEqual([coming.map(({ units }) => units), atDock, stored, displayed, soldToday, carried, withCustomers], [[24], 0, 8, 10, 6, 0, 0])
  assert.equal(24 + stored + displayed + (soldToday ?? 0), 48)
  assert.equal(shelves.reduce((sum, { units }) => sum + units, 0), displayed)
  for (const { furniture, holds: most } of shelves) assert.equal(most, holds(getFurniture(furniture.model).space, 'fresh-milk'))
  assert.deepEqual([product.empty.coming, product.empty.shelves, product.empty.can.restock], [[], [], hidden])
})

test('formati.md, 6: in «Assegna prodotto» ogni prodotto sta in un elenco solo, nell’ordine del catalogo, anche quello che aspetta un ripiano', () => {
  const all = order.full.items.map(({ product }) => product)
  for (const { model, shelves, choices, unfit } of [assign.full, assign.empty]) {
    const both = [...choices, ...unfit].map((one) => one.product)
    assert.deepEqual([both.length, new Set(both).size], [64, 64])
    for (const some of [choices, unfit]) assert.deepEqual(some.map(({ product }) => product), all.filter((product) => some.some((one) => one.product === product)))
    for (const one of choices) assert.equal(one.holds, shelves.length * holds(getFurniture(model).space, one.product))
  }
  assert.deepEqual(assign.full.choices.filter(({ waiting, arriving }) => waiting + arriving > 0), [{ product: 'ricotta', waiting: 0, arriving: 12, holds: 16 }, { product: 'fresh-pasta', waiting: 12, arriving: 12, holds: 12 }])
  // nel frigo la pasta secca no, sullo scaffale il latte no: ognuno con il suo motivo (ME-102)
  assert.deepEqual(assign.full.unfit.find((one) => one.product === 'spaghetti')?.why, { code: 'shelf.wrongShape', product: 'spaghetti' })
  assert.equal(assign.empty.choices.length, 54)
  assert.deepEqual([assign.full.label, assign.full.can.free, assign.empty.label, assign.empty.can.free], ['butter', null, null, hidden])
})

test('formati.md, 6: vendendo il frigo di SC-60 ogni suo pezzo ha un posto, e tornano 375 €', () => {
  const inside = new Map<CatalogId, number>()
  for (const { product: id, units } of PAGES.furniture.full.shelves) if (id && units > 0) inside.set(id, (inside.get(id) ?? 0) + units)
  assert.deepEqual(sale.full.goods.map((one) => [one.product, one.stockroom + one.dock]), [...inside])
  // tre posti dello scarico: uno di mozzarella e due di panna
  assert.equal(sale.full.goods.reduce((sum, one) => sum + crates(one.product, one.dock), 0), 3)
  assert.deepEqual(sale.full.withoutShelf, [...new Set(PAGES.furniture.full.shelves.map(({ label }) => label))])
  for (const { model, value, percent } of [sale.full, sale.empty]) assert.equal(value, (getFurniture(model).price * percent) / 100)
  // «Ti tornano 45 €» (SC-62)
  assert.deepEqual([sale.empty.percent, euros(sale.empty.value)], [30, '45,00 €'])
})

test('formati.md, 6: gli avvisi vanno dal più grave e poi dal più recente, e quelli da leggere sono i tre della barra', () => {
  const { at, notices: list } = notices.full, order = ['urgent', 'warning', 'info']
  const sorted = [...list].sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level) || b.since - a.since)
  assert.deepEqual(list, sorted)
  // i livelli della tabella di formati.md, 7
  assert.deepEqual(list.map(({ level }) => level), ['warning', 'warning', 'warning', 'info', 'info'])
  assert.ok(list.every(({ since, until }) => since <= at && until === null))
  assert.equal(list.filter(({ read }) => !read).length, PAGES.bar.full.bell.unread)
  assert.deepEqual([at, list[0]], [PAGES.bar.full.minute, PAGES.bar.full.bell.fresh[0]])
  assert.deepEqual(list.map((one) => plain(sayNotice(one, 'it').second)), [
    'Nel retro ce n’è: rifornisci.', '3 clienti aspettano: servi tu.', '2 colli sono allo scarico: aggiungi uno scaffale.', '12 sono in magazzino, 2 allo scarico.', 'Soldi di venerdì: +28,40 €.',
  ])
  assert.deepEqual(notices.empty.notices, [])
})

test('formati.md, 6: lo scarico ha sei posti, e in ognuno al massimo un collo (ME-43)', () => {
  for (const { crates: spots, says } of [dock.full, dock.empty]) {
    const taken = spots.flatMap((spot) => spot ?? [])
    assert.equal(spots.length, 6)
    for (const { product: id, units, holds: most } of taken) assert.ok(most === getProduct(id).crate && units > 0 && units <= most)
    assert.equal(sayCard(says, 'it'), taken.length ? `Qui ci sono ${taken.length} colli.` : 'Qui non c’è niente.')
  }
  assert.deepEqual([dock.full.can.store, dock.empty.can.store], [null, { code: 'store.nothing' }])
})

test('formati.md, 6: sul camion si contano i colli rimasti a bordo, e se non è rimasto niente quelli che porta', () => {
  for (const { says, goods } of [truck.full, truck.empty]) {
    for (const one of goods) assert.ok(one.crates === crates(one.product, one.units) && one.aboard <= one.units)
    const left = goods.reduce((sum, one) => sum + crates(one.product, one.aboard), 0), brought = goods.reduce((sum, one) => sum + one.crates, 0)
    assert.deepEqual(says, left ? { code: 'truck.holding', crates: left } : { code: 'truck.brings', crates: brought })
  }
})

test('formati.md, 6: il proprietario ha in mano un collo del prodotto che sta portando; da fermo non ha pulsanti', () => {
  const { says, holds: inHand, can } = owner.full
  assert.deepEqual([says, inHand, can], [{ code: 'owner.restock', product: 'spaghetti' }, [{ product: 'spaghetti', units: getProduct('spaghetti').crate }, { product: 'fresh-milk', units: getProduct('fresh-milk').crate }], { stop: null, putBack: null }])
  assert.deepEqual([owner.empty.holds, owner.empty.can satisfies Can<'stop' | 'putBack'>], [[], { stop: hidden, putBack: hidden }])
  assert.ok(owner.full.at > DAY)
})

test('formati.md, 6: «Da riordinare» c’è dove gli esempi lo dicono: gli spaghetti di ME-E16, e i tre prodotti sul pulsante della barra', () => {
  const [spaghetti] = order.full.items
  assert.deepEqual(spaghetti.stock, { have: spaghetti.have, min: 15, max: holds(getFurniture('wall-shelf-small').space, 'spaghetti'), space: 30, module: false, crates: 1 })
  // il latte non ha un modulo: contano i suoi tre ripiani, e anche ciò che c'è sopra
  const { stock, shelves, coming, stockroom: stored, displayed } = product.full
  assert.deepEqual([stock?.space, stock?.have], [shelves.reduce((sum, one) => sum + one.holds, 0), coming[0].units + stored + displayed])
  assert.deepEqual([stockroom.full.goods[0].stock?.have, stockroom.full.freeModules, 'freeModules' in stockroom.empty, PAGES.bar.full.toReorder, 'toReorder' in PAGES.bar.empty], [100, 0, false, 3, false])
})

test('formati.md, 6: il cliente d’esempio è Marco di CL-E10: 17 visite, 85 € con sé, 8 articoli su 12 nel carrello per 32,40 €', () => {
  const { goods, total, visit, at } = customer.full
  assert.deepEqual([visit!.name, visit!.visits, visit!.regular, euros(visit!.budget), euros(total)], ['Marco Rossi', 17, true, '85,00 €', '32,40 €'])
  assert.deepEqual([visit!.found, visit!.wanted, visit!.carrier, visit!.satisfaction, visit!.patience, visit!.doing], [8, 12, 'cart', 860, 540, { is: 'seeking', product: 'fresh-milk' }])
  assert.equal(goods.length, 8)
  assert.equal(plain(format.it.hour(at)), '17:26')
  assert.deepEqual([customer.empty.goods, customer.empty.total, customer.empty.visit?.found, customer.empty.visit?.wanted], [[], 0, 0, 3])
})

test('formati.md, 6: c’è un esempio di chi compra, di chi è in fila e di chi è uscito, con e senza la spesa; i conti tornano in tutti', () => {
  const { inLine, left, gaveUp } = MOMENTS, said = ({ visit }: CustomerPage): string => `${visit!.name}: ${sayVisitor(visit!, 'it')}`
  assert.deepEqual([customer.full, customer.empty, inLine, left, gaveUp].map(said), [
    'Marco Rossi: Famiglia di 3, 17 visite', 'Giulia Serra: Studentessa, 1 visita', 'Anna Ferri: Lavoratrice, 4 visite', 'Sara Conti: Studentessa, sabato 09:15', 'Elena Bianchi: Famiglia di 2, sabato 18:13',
  ])
  assert.deepEqual([euros(inLine.total), euros(left.total), euros(gaveUp.total)], ['14,90 €', '16,80 €', '0,00 €'])
  assert.deepEqual([sayDoing(inLine.visit!, 'it').strong.replaceAll('\u00a0', ' '), sayDoing(gaveUp.visit!, 'it').strong], ['In fila da 16 minuti', 'Prodotto mancante'])
  for (const { goods, total, visit, at } of [customer.full, customer.empty, inLine, left, gaveUp]) {
    const { list, found, wanted, budget, thoughts, carrier } = visit!, has = list.filter(({ cost }) => cost !== null), pieces = list.reduce((sum, { units }) => sum + units, 0)
    assert.deepEqual([found, wanted], [has.length, list.length])
    assert.deepEqual(has.map(({ product: id, units, cost }) => ({ product: id, units, cost })), goods)
    for (const { product: id, units, cost } of goods) assert.equal(cost, units * getProduct(id).price)
    assert.ok(total <= budget && thoughts.length <= 4 && thoughts.every((one, turn) => one.at <= at && (turn === 0 || one.at < thoughts[turn - 1].at)))
    assert.equal(carrier, pieces <= CARRIES.hand ? 'hand' : pieces <= CARRIES.basket ? 'basket' : 'cart')
  }
})

test('formati.md, 6: nel negozio finto la scheda di un cliente segue la sua visita; ciò che ha preso resta dopo la cassa, e quando esce non c’è più', () => {
  const shop = new FakeShop(GAME), read = (id: number): CustomerPage | null => readPage(shop, { page: 'customer', of: id }) as CustomerPage | null
  shop.advance(shop.now + MINUTE)
  const [first] = [...shop.people.values()].filter(({ look }) => look.kind === 'customer'), { id } = first.look, seen = new Set<number>(), does = new Set<string>()
  assert.equal(read(shop.person(0).look.id), null, 'il proprietario non è un cliente')
  let most = 0
  for (let step = 0; step < 2_400 && read(id) !== null; step++) {
    const { goods, total, visit } = read(id)!, units = goods.reduce((sum, one) => sum + one.units, 0)
    assert.ok(units >= most && total <= visit!.budget, 'ciò che ha preso non sparisce')
    assert.equal(total, visit!.list.reduce((sum, { cost }) => sum + (cost ?? 0), 0))
    assert.equal(visit!.found, goods.length)
    if (first.goods.length) assert.equal(units, first.goods.length)
    most = units
    seen.add(total)
    does.add(visit!.doing.is)
    shop.advance(shop.now + 100)
  }
  assert.equal(read(id), null)
  assert.ok(seen.size > 1 && seen.has(0))
  // trova la cassa libera: in fila non ci sta nemmeno un decimo di minuto
  assert.deepEqual([...does].filter((is) => is !== 'inLine'), ['coming', 'seeking', 'toCheckout', 'paying', 'leaving'])
})
