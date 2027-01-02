// Che cosa devono dire le pagine della merce, scritto a mano dal quaderno: quanti pezzi e dove (ME-09, ME-10), quanto posto resta (ME-33),
// il conto di un ordine (ME-28, ME-32, ME-41), e di ogni pulsante se è acceso, o il motivo vero per cui è spento (ME-102, SC-59…62, SC-84).
import assert from 'node:assert/strict'
import { readPage, snapshot } from '../../src/rules'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { OrderLine } from '../../src/shared/commands'
import type { PageRequest } from '../../src/shared/pages'
import type { AssignPage } from '../../src/shared/pages/assign'
import type { BarPage } from '../../src/shared/pages/bar'
import type { CartPage } from '../../src/shared/pages/cart'
import type { DockPage } from '../../src/shared/pages/dock'
import type { FurniturePage, ShelfCard } from '../../src/shared/pages/furniture'
import type { NoticesPage } from '../../src/shared/pages/notices'
import type { OrderPage } from '../../src/shared/pages/order'
import type { OrdersPage } from '../../src/shared/pages/orders'
import type { OwnerPage } from '../../src/shared/pages/owner'
import type { ParcelPage } from '../../src/shared/pages/parcel'
import type { ProductPage } from '../../src/shared/pages/product'
import type { SalePage } from '../../src/shared/pages/sale'
import type { Stock } from '../../src/shared/pages/stock'
import type { StockroomPage } from '../../src/shared/pages/stockroom'
import type { TruckPage } from '../../src/shared/pages/truck'
import type { NoOrder, Remedy } from '../../src/shared/notices'
import type { Reason } from '../../src/shared/reasons'
import { BAGS, CHECKOUT, MODELS, PRODUCTS, fitsIn, named, type Written } from './by-hand'
import { dayOf, isDock, settle, sum } from './by-hand-goods'
import type { Workbook } from './by-hand-work'
import type { TwoGames } from './two-games'

const products = Object.keys(PRODUCTS), HIDDEN: Reason = { code: 'impossible' }
const isRack = ({ model }: Written): boolean => MODELS[model].room === 'R'
const byName = <T extends { readonly product: CatalogId }>(rows: readonly T[]): readonly T[] => [...rows].sort((a, b) => (a.product < b.product ? -1 : 1))
const cratesOf = (product: CatalogId, units: number): number => Math.ceil(units / PRODUCTS[product].crate)

/** Dove sono i pezzi di un prodotto, un posto per volta. */
function places(book: Workbook, bought: Readonly<Record<CatalogId, number>>) {
  const inside = (rack: boolean, product: CatalogId): number => sum(book.pieces.filter((piece) => isRack(piece) === rack).flatMap(({ shelves }) => shelves.filter((shelf) => shelf.product === product)))
  return (product: CatalogId) => {
    const dock = sum(book.dock.flatMap((spot) => (spot?.product === product ? [spot] : []))), stockroom = inside(true, product), displayed = inside(false, product)
    const carried = sum(book.hands.filter((held) => held.product === product)), coming = sum(book.deliveries.flatMap(({ goods }) => goods.filter((some) => some.product === product)))
    // chi somma i numeri deve ritrovare tutta la merce che ha pagato (ME-10): il resto è dai clienti
    return { dock, stockroom, displayed, carried, coming, withCustomers: (bought[product] ?? 0) - dock - stockroom - displayed - carried - coming }
  }
}

/** Dove porta un avviso (SC-127): lo scarico, con la sua scheda; oppure la scheda del prodotto, se è da ordinare. */
const DOCK = { page: { page: 'dock' } }
const waysOut = ({ then }: Remedy | NoOrder, product: CatalogId): object | null =>
  (then === 'order' || then === 'tooPoor' ? { page: { page: 'product', of: product } } : then === 'aboard' || then === 'makeRoom' ? DOCK : null)
const BUTTONS: Readonly<Record<string, string>> = {
  restock: 'Rifornisci', assign: 'Assegna prodotto', free: 'Libera', takeBack: 'Riporta in magazzino', store: 'Porta in magazzino', putBack: 'Rimetti a posto', stop: 'Fermati',
  build: 'Monta', move: 'Sposta', sell: 'Vendi', pay: 'Paga',
}
/** Un pulsante e la sua risposta: «Rifornisci: restock.full», o «Rifornisci: acceso». */
type Told = (button: string, why: Reason | null) => void

/**
 * Il quaderno sotto, le pagine sopra. `cart` è un carrello qualunque, `some` i ripiani di un arredo scelti per «Assegna prodotto». A `told` si
 * dice di ogni pulsante se era acceso, o perché no.
 */
export function checkTablet(game: TwoGames, cart: readonly OrderLine[] = [], some: { readonly id: Id; readonly shelves: readonly number[] } | null = null, told: Told = () => undefined): void {
  // `seen` è come `book`, con i pezzi di chi sta sistemando un ripiano: le schede dicono quelli, gli avvisi e i motivi quelli dei conti
  const { state, book } = game, seen = book.seen(), where = places(book, book.bought), whereSeen = places(seen, book.bought), read = <Page>(request: PageRequest): Page => readPage(state, request) as Page
  const same = (page: string, got: unknown, by: unknown): void => assert.deepEqual(got, by, `${game.where()}\nla pagina ${page} non dice ciò che c’è scritto nel quaderno`)
  const working = book.job?.work.kind, now = book.now
  // i ripiani che restano a chi rifornisce: un ordine per un prodotto solo salta quelli che intanto ne hanno preso un altro (ME-54)
  const work = book.job?.work, toFill = (book.job?.list ?? []).filter((one) => work?.kind !== 'restockProduct' || (book.pieces.some(({ id }) => one.startsWith(`${id}.`)) && book.shelf(one).label === work.product))

  /** La scorta, finché nessuno cambia i due numeri (ME-67, ME-70, ME-71): con un modulo contano i moduli e ciò che sta nel retro; senza, i ripiani e tutto ciò che non è dei clienti (ME-105). */
  const stockOf = (product: CatalogId): Stock | null => {
    const its = book.pieces.filter(({ stage }) => stage === 'ready').flatMap((piece) => piece.shelves.filter(({ label }) => label === product).map(() => ({ rack: isRack(piece), fits: fitsIn(piece.model, product) })))
    if (product === BAGS || its.length === 0) return null
    const inBack = its.some(({ rack }) => rack), space = its.filter(({ rack }) => rack === inBack).reduce((total, { fits }) => total + fits, 0), { crate } = PRODUCTS[product]
    const { dock, stockroom, coming, displayed, carried } = where(product), have = dock + stockroom + coming + (inBack ? 0 : displayed + carried)
    const min = Math.floor(inBack ? space / 5 : space / 2), max = inBack ? Math.ceil((space * 4) / 5) : space
    let crates = have <= min ? 1 : 0
    while (crates > 0 && have + (crates + 1) * crate <= max) crates++
    return { have, min, max, space, module: inBack, crates }
  }
  const isShort = (product: CatalogId): boolean => (stockOf(product)?.crates ?? 0) > 0

  // ------------------------------------------------------------ dov'è la merce

  const buttons = (can: object): void => { for (const [key, why] of Object.entries(can)) told(BUTTONS[key] ?? key, why as Reason | null) }
  const orderPage = read<OrderPage>({ page: 'order' })
  same('order', byName(orderPage.items.map(({ product, crate, cost, have, coming, stock = null }) => ({ product, crate, cost, have, coming, stock }))), byName(products.map((product) => {
    const { crate, cost } = PRODUCTS[product], { dock, stockroom, displayed, carried, withCustomers, coming } = where(product)
    return { product, crate, cost: crate * cost, have: dock + stockroom + displayed + carried + withCustomers, coming, stock: stockOf(product) }
  })))
  assert.equal(orderPage.sent, book.deliveries.length)
  const left = (arrives: number, here: boolean): number => (here ? 0 : Math.ceil((arrives - now) / 1_000) * 1_000)
  same('orders', read<OrdersPage>({ page: 'orders' }).deliveries, book.deliveries.map(({ order, arrives, here, goods }) => ({
    order, arrives, left: left(arrives, here), goods: goods.map(({ product, units }) => ({ product, units, crates: cratesOf(product, units) })),
  })))

  /** Il posto che resta nei moduli, in centesimi, con ciò che è in viaggio già arrivato; un posto promesso, o di ciò che è in mano, è pieno. */
  const board = book.after().filter((slot) => !isDock(slot.where)), used = board.reduce((total, { product, units }) => total + (product === null ? 0 : Math.round(units * PRODUCTS[product].size * 100)), 0)
  const space = book.pieces.filter((piece) => isRack(piece) && piece.stage === 'ready').reduce((total, { model }) => total + MODELS[model].space * MODELS[model].shelves * 100, 0), room = { free: space - used, space }
  /** SQ-156: finito vuol dire che non ne resta un pezzo su nessun ripiano; di una cassa contano solo le sue buste (ME-112). */
  const card = (piece: Written, index: number): ShelfCard => {
    const { label, product, units } = seen.get(piece.id).shelves[index], shelves = [index + 1], shown = product ?? label, rack = isRack(piece), till = piece.model === CHECKOUT
    const work = (kind: 'restock' | 'takeBack'): Reason | null => book.whyNotWork({ kind, furniture: piece.id, shelves })
    return {
      product: shown, label, units, holds: shown === null ? 0 : fitsIn(piece.model, shown), missing: !rack && label !== null && (till ? units === 0 : whereSeen(label).displayed === 0),
      can: {
        restock: rack || label === null ? HIDDEN : work('restock'), assign: till ? HIDDEN : null, free: till || label === null ? HIDDEN : book.whyNotLabel(piece.id, shelves, null),
        takeBack: rack || till ? HIDDEN : work('takeBack'),
      },
    }
  }
  assert.equal(read<BarPage>({ page: 'bar' }).toReorder ?? 0, products.filter(isShort).length, `${game.where()}\nquanti sono da riordinare`)
  const { room: left1, goods: rows, racks, freeModules } = read<StockroomPage>({ page: 'stockroom' }), labels = book.pieces.filter(isRack).flatMap(({ shelves }) => shelves.map(({ label }) => label))
  same('stockroom', left1, room)
  same('stockroom', byName(rows.map(({ stock = null, ...row }) => ({ ...row, stock }))), byName(products.map((product) => { const { stockroom, dock, coming } = where(product); return { product, stockroom, dock, coming, stock: stockOf(product) } })
    .filter(({ product, stockroom, dock, coming }) => stockroom + dock + coming > 0 || labels.includes(product) || isShort(product))))
  // prima ciò che è da riordinare (SC-80)
  assert.deepEqual(rows.map(({ product }) => isShort(product)), rows.map(({ product }) => isShort(product)).sort((a, b) => Number(b) - Number(a)), game.where())
  const inRacks = book.pieces.filter((piece) => isRack(piece) && piece.stage === 'ready').flatMap(({ shelves }) => shelves)
  assert.equal(freeModules, inRacks.length > 0 ? inRacks.filter(({ label, units }) => label === null && units === 0).length : undefined, `${game.where()}\ni moduli liberi`)
  assert.ok(rows.every(({ product }, index) => product !== BAGS || index === rows.length - 1), 'i materiali sono in fondo')
  same('stockroom', racks, book.pieces.filter((piece) => isRack(piece) && piece.stage === 'ready').map((piece) => ({ ...named(piece), shelves: piece.shelves.map((_, index) => card(piece, index)) })))

  const dockPage = read<DockPage>({ page: 'dock' }), waiting = book.deliveries.filter(({ here }) => here).flatMap(({ goods }) => goods), shown = book.dock.filter((spot, index) => index < 6 || spot !== null), full = shown.filter((spot) => spot !== null).length
  same('dock', { says: dockPage.says, coming: dockPage.coming, room: dockPage.room, crates: dockPage.crates, can: { store: dockPage.can.store } }, {
    says: waiting.length > 0 ? { code: 'dock.holding', crates: waiting.reduce((total, { product, units }) => total + cratesOf(product, units), 0) }
      : full === shown.length ? { code: 'dock.full' } : full > 0 ? { code: 'dock.crates', crates: full } : { code: 'dock.empty' },
    coming: working === 'store', room, crates: shown.map((spot) => spot && { product: spot.product, units: spot.units, holds: PRODUCTS[spot.product].crate }),
    // se la sta già portando, al posto del pulsante c'è la riga che lo dice (SC-57)
    can: { store: working === 'store' ? HIDDEN : book.whyNotWork({ kind: 'store' }) },
  })
  buttons(dockPage.can)
  // i colli che si vedono nel cassone (ME-35), in ordine: di ogni prodotto per primo quello già cominciato. Da tredici minuti prima si vede già chi arriva
  if (!book.deliveries.some(({ here, arrives }) => !here && arrives - book.now <= 13_000)) {
    same('il cassone del camion', snapshot(state).cargo, waiting.flatMap(({ product, units }) => {
      const { crate } = PRODUCTS[product], crates = cratesOf(product, units)
      return Array.from({ length: crates }, (_, index) => ({ product, units: index === 0 ? units - (crates - 1) * crate : crate }))
    }))
  }
  const truck = read<TruckPage | null>({ page: 'truck' })
  if (waiting.length > 0) assert.ok(truck, 'con della merce a bordo il camion è ancora lì')
  if (truck) for (const { product, units, crates, aboard } of truck.goods) {
    assert.equal(crates, cratesOf(product, units))
    assert.equal(aboard, sum(waiting.filter((one) => one.product === product)), `${game.where()}\n${product} a bordo`)
  }

  // ------------------------------------------------------------ gli avvisi della merce (SC-125, SC-131, SQ-156, ME-35, ME-41, ME-112)

  const show = book.pieces.filter((piece) => !isRack(piece) && piece.stage === 'ready'), displays = show.filter(({ model }) => model !== CHECKOUT)
  /** Se un collo di quel prodotto sta andando in un ripiano della sala, o di quell'arredo. */
  const isGoing = (product: CatalogId, id: Id | null): boolean => book.trips.some((trip) => trip.product === product && trip.put.some(({ where: to }) =>
    !isDock(to) && (id === null || to.startsWith(`${id}.`)) && book.pieces.some((piece) => to.startsWith(`${piece.id}.`) && !isRack(piece))))
  /** «La prima che vale». Di una cassa conta solo chi porta le buste proprio lì. */
  const remedy = (product: CatalogId, till: Id | null = null): Remedy => {
    const { dock, stockroom, carried } = where(product), next = book.deliveries.find(({ goods }) => goods.some((some) => some.product === product))
    // o il suo collo è già in viaggio, anche per un lavoro che aspetta (ME-58)
    const isAsked = isGoing(product, till) || toFill.some((one) => book.pieces.some(({ id }) => one.startsWith(`${id}.`) && (till === null || id === till)) && book.shelf(one).label === product)
    if (dock + stockroom + carried > 0) return { then: isAsked ? 'coming' : 'restock' }
    return !next ? { then: 'order' } : next.here ? { then: 'aboard' } : { then: 'arrives', at: next.arrives }
  }
  /** «Ordina» solo se passerebbe: se no manca il posto, poi i soldi (ME-113). */
  const bagsOrder = (): Remedy | NoOrder => {
    const why = book.whyNotOrder([{ product: BAGS, crates: 1 }], 700)
    return why?.code === 'order.noRoom' ? { then: 'makeRoom' } : why?.code === 'money.short' ? { then: 'tooPoor', missing: why.missing } : { then: 'order' }
  }
  const finished = [...new Set(displays.flatMap(({ shelves }) => shelves.flatMap(({ label }) => label ?? [])))].filter((product) => where(product).displayed === 0)
  /** Un collo allo scarico, meno ciò che sta già andando a prendere, che in un modulo potrebbe stare e che non ci entra più tutto. */
  const modules = book.board().filter((slot) => !isDock(slot.where)), fetched = (spot: number): number => sum(book.trips.flatMap(({ take }) => take).filter((part) => part.where === `d${spot}`))
  const crowded = book.dock.filter((spot, index) => spot !== null && book.pieces.some((piece) => isRack(piece) && piece.stage === 'ready' && fitsIn(piece.model, spot.product) > 0)
    && spot.units > fetched(index) && settle(modules, spot.product, spot.units - fetched(index)).left > 0).length
  // il negozio qui è sempre chiuso: se nessuna cassa ha una busta, per quello non può aprire (PA-127)
  const tills = show.filter(({ model }) => model === CHECKOUT), noBags = tills.every(({ shelves }) => shelves[0].units === 0)
  const aboardCrates = waiting.reduce((total, { product, units }) => total + cratesOf(product, units), 0)
  const isTold = (day: number): boolean => read<NoticesPage>({ page: 'notices' }).notices.some(({ code, since }) => code === 'delivery.arrived' && dayOf(since) === day)
  const troubles: readonly { readonly code: string; readonly about: Id | CatalogId | null; readonly data: object; readonly goTo: object; readonly level?: string }[] = [
    ...tills.filter(({ shelves }) => shelves[0].units <= 50).map((piece) => {
      const first = remedy(BAGS, piece.id), how = first.then === 'order' ? bagsOrder() : first, data = { furniture: named(piece), units: piece.shelves[0].units, ...how }, goTo = waysOut(how, BAGS) ?? { furniture: piece.id }
      return noBags ? { code: 'checkout.bags', about: piece.id, data: { ...data, stops: 'opening' }, goTo, level: 'urgent' } : { code: 'checkout.bags', about: piece.id, data, goTo }
    }),
    ...(displays.length > 0 && displays.every(({ shelves }) => shelves.every(({ units }) => units === 0)) && finished.every((product) => ['restock', 'order'].includes(remedy(product).then)) ? [{ code: 'shop.nothingToSell', about: null, data: {}, goTo: { furniture: displays[0].id } }] : []),
    ...finished.map((product) => { const how = remedy(product); return { code: 'product.missing', about: product, data: how, goTo: waysOut(how, product) ?? { furniture: displays.find(({ shelves }) => shelves.some(({ label }) => label === product))!.id } } }),
    ...(crowded > 0 ? [{ code: 'stockroom.full', about: null, data: { crates: crowded }, goTo: DOCK }] : []),
    ...(aboardCrates > 0 ? [{ code: 'truck.holding', about: null, data: { crates: aboardCrates }, goTo: DOCK }] : []),
    ...book.pieces.filter(({ stage }) => stage === 'parcel').map((piece) => ({ code: 'parcel.arrived', about: piece.id, data: { furniture: named(piece) }, goTo: { furniture: piece.id }, level: 'info' })),
    ...book.pieces.filter(({ id }) => book.fresh.has(id)).map((piece) => ({
      code: 'furniture.ready', about: piece.id, data: { furniture: named(piece), then: isRack(piece) ? 'store' : piece.model === CHECKOUT ? 'serve' : 'product' }, goTo: { furniture: piece.id }, level: 'info',
    })),
    // dopo sette giorni una consegna non è più una notizia, nemmeno se nessuno l'ha letta (SC-130). Nemmeno quando allo scarico non ne resta un
    // collo; e se poi ne torna uno dal magazzino resta finita: allora vale ciò che dice il gioco
    ...[...book.arrived].filter(([day, { dock }]) => day >= dayOf(now) - 7 && (dock === 0 || ((waiting.length > 0 || book.dock.some((spot) => spot !== null)) && isTold(day)))).map(([, data]) => ({ code: 'delivery.arrived', about: null, data, goTo: { page: { page: 'stockroom' } }, level: 'info' })),
  ]
  // i campi in ordine: il gioco e il quaderno non li scrivono nello stesso, e due consegne con gli stessi colli si scambierebbero
  const key = (one: { readonly code: string; readonly about: Id | CatalogId | null; readonly data: object }): string => `${one.code} ${one.about} ${JSON.stringify(Object.entries(one.data).sort(([a], [b]) => (a < b ? -1 : 1)))}`
  const inOrder = <One extends Parameters<typeof key>[0]>(all: readonly One[]): readonly One[] => [...all].sort((a, b) => (key(a) < key(b) ? -1 : 1))
  const open = read<NoticesPage>({ page: 'notices' }).notices, listed = open.filter(({ code }) => code !== 'day.closed')
  same('notices', inOrder(listed.map(({ code, about, data, goTo, level }) => ({ code, about, data, goTo: 'cell' in goTo ? DOCK : goTo, level }))), inOrder(troubles.map((one) => ({ ...one, data: { ...one.data }, level: one.level ?? 'warning' }))))
  for (const { code, data, level } of troubles) told(`avviso ${code}${'then' in data ? ` ${String(data.then)}` : ''}${level === 'urgent' ? ', urgente' : ''}`, null)
  const { bell } = read<BarPage>({ page: 'bar' })
  // senza un livello scritto è un «!»
  const worst = troubles.some(({ level }) => level === 'urgent') ? 'urgent' : troubles.some(({ level }) => level === undefined) ? 'warning' : 'info'
  same('bar', [bell.unread, bell.worst], [open.length, open.length === 0 ? null : worst])

  // ------------------------------------------------------------ le schede

  for (const piece of book.pieces) {
    const { id, stage, model } = piece, page = read<FurniturePage | ParcelPage>({ page: 'furniture', of: id }), { price, resale, build } = MODELS[model], sell = book.whyNotSell(id)
    assert.deepEqual([page.id, page.model, page.number, page.paid, page.resale], [id, model, piece.number, price, resale])
    buttons(page.can)
    // «Vendi» (SC-62, CO-70…72, CO-75): il 30%, dove va la merce, chi resta senza un posto, e se è l'ultima cassa o l'ultimo scaffale pronto
    const kind = (one: Written): string => (isRack(one) ? 'rack' : one.model === CHECKOUT ? 'checkout' : 'shelf'), others = book.pieces.filter((one) => one !== piece && kind(one) === kind(piece))
    const theirLabels = new Set(others.flatMap(({ shelves }) => shelves.map(({ label }) => label))), its = piece.shelves.map((shelf) => shelf.label ?? (isRack(piece) ? null : shelf.product))
    const { value, percent, goods, withoutShelf, last, can } = read<SalePage>({ page: 'sale', of: id })
    same(`sale ${id}`, { value, percent, goods, withoutShelf, last, can }, {
      value: resale, percent: 30, goods: book.leaving(id), withoutShelf: model === CHECKOUT ? [] : [...new Set(its.flatMap((product) => (product === null || theirLabels.has(product) ? [] : [product])))],
      last: isRack(piece) || stage !== 'ready' || others.some((one) => one.stage === 'ready') ? null : kind(piece), can: { sell },
    })
    for (const [line, isThere] of [['dove va la merce', goods.length > 0], ['chi resta senza un ripiano', withoutShelf.length > 0], [`è l’unico: ${last}`, last !== null]] as const) if (isThere) told(`Vendi dice ${line}`, null)
    if (page.page === 'parcel') {
      const isGoing = book.job?.work.kind === 'build' && book.job.work.furniture === id
      const togo = stage === 'ghost' ? piece.arrives - now : build * 1_000 - (book.built.get(id) ?? 0) - (book.gesture?.kind === 'build' && book.gesture.id === id ? now - book.since : 0)
      same(`furniture ${id}`, { says: page.says, coming: page.coming, can: page.can }, {
        says: { code: stage === 'ghost' ? 'parcel.onTheWay' : 'parcel.toBuild', left: Math.ceil(togo / 1_000) * 1_000 }, coming: isGoing,
        can: { build: stage === 'ghost' || isGoing ? HIDDEN : book.whyNotWork({ kind: 'build', furniture: id }), move: null, sell },
      })
      continue
    }
    const shelves = piece.shelves.map((_, index) => card(piece, index)), gone = shelves.find(({ missing }) => missing)
    // sta già portando la merce lì: uno di quei ripiani gli resta da riempire, e di quel prodotto ce n'è, in mano sua o nel retro (SC-57)
    const coming = piece.shelves.some(({ label }) => label !== null && isGoing(label, id)) || toFill.some((one) => {
      const label = one.startsWith(`${id}.`) ? book.shelf(one).label : null, there = label === null ? null : where(label)
      return there !== null && there.dock + there.stockroom + there.carried > 0
    })
    same(`furniture ${id}`, { shelves: page.shelves, coming: page.coming, sell: page.can.sell, move: page.can.move }, { shelves, coming, sell, move: null })
    for (const { can } of page.shelves) buttons(can)
    if (isRack(piece)) continue
    same(`furniture ${id}`, page.says, model === CHECKOUT ? (gone ? { code: 'bags.missing' } : { code: 'nothing.missing' })
      : gone ? { code: 'product.missing', product: gone.label } : shelves.every(({ label }) => label === null) ? { code: 'shelves.free' } : { code: 'nothing.missing' })
  }
  const ownerPage = read<OwnerPage>({ page: 'owner' }), held = [...new Set([...seen.trips, ...seen.hands].map(({ product }) => product))]
  same('owner', { holds: ownerPage.holds, can: ownerPage.can }, {
    // un collo per voce, dal primo che poserà: se sono due dello stesso prodotto, prima quello pieno (ME-59, SC-59)
    holds: held.flatMap((product) => { const { carried } = whereSeen(product), { crate } = PRODUCTS[product]; return Array.from({ length: cratesOf(product, carried) }, (_, index) => ({ product, units: Math.min(crate, carried - index * crate) })) }),
    can: { stop: book.isBusy ? null : HIDDEN, putBack: book.hands.length > 0 && working !== 'putBack' ? book.whyNotWork({ kind: 'putBack' }) : HIDDEN },
  })
  buttons(ownerPage.can)
  for (const product of products) {
    const page = read<ProductPage>({ page: 'product', of: product }), { dock, stockroom, displayed, carried, withCustomers } = whereSeen(product)
    const shelves = seen.pieces.filter((piece) => !isRack(piece) && piece.stage === 'ready').flatMap((piece) => piece.shelves.flatMap(({ label, product: here, units }, index) =>
      (label === product || here === product ? [{ furniture: named(piece), shelf: index + 1, units: here === product ? units : 0, holds: fitsIn(piece.model, product), assigned: label === product }] : [])))
    const { coming, soldToday, soldInWeek, can, ...rest } = page
    same(`product ${product}`, [rest.dock, rest.stockroom, rest.displayed, rest.carried, rest.withCustomers, coming, soldToday, soldInWeek, page.shelves, can.restock, page.reserve], [
      dock, stockroom, displayed, carried, withCustomers, book.deliveries.flatMap(({ arrives, goods }) => goods.flatMap((one) => (one.product === product ? [{ units: one.units, arrives }] : []))), ...(product === BAGS ? [null, null] : [0, 0]), shelves,
      shelves.some(({ assigned }) => assigned) ? book.whyNotWork({ kind: 'restockProduct', product }) : HIDDEN,
      // SO-32, SO-33: qui non si vende niente
      { worth: { shop: (displayed + withCustomers) * PRODUCTS[product].cost, back: (dock + stockroom + carried) * PRODUCTS[product].cost }, days: null, income: 0 },
    ])
    told('Rifornisci tutti', can.restock)
  }

  // ------------------------------------------------------------ il carrello, e «Assegna prodotto»

  if (cart.length > 0) {
    const page = read<CartPage>({ page: 'cart', cart }), fits = book.fitting(cart), total = book.cost(cart), crates = cart.reduce((all, line) => all + line.crates, 0), all = fits.reduce((sofar, one) => sofar + one, 0)
    // un collo per volta: se una sua parte va allo scarico conta lì (ME-41), e anche se non ha un posto: va nel settimo (ME-113)
    const after = book.after(), toDock = cart.reduce((count, { product }, index) => {
      for (let crate = 0; crate < fits[index]; crate++) {
        const { parts, left } = settle(after, product, PRODUCTS[product].crate)
        if (left > 0 || parts.some((part) => isDock(part.where))) count++
      }
      return count
    }, 0)
    const smaller = all === crates ? null : cart.map(({ product }, index) => ({ product, crates: fits[index] })).filter((line) => line.crates > 0)
    same('cart', [page.crates, page.units, page.goods, page.transport, page.total, page.after, page.arrivals, page.stockroom, page.dock, page.smaller, page.can.pay], [
      crates, cart.reduce((units, line) => units + line.crates * PRODUCTS[line.product].crate, 0), total - 150 - 50 * crates, 150 + 50 * crates, total, total > book.balance && !book.lastBags(cart) ? null : book.balance - total,
      [{ at: Math.floor((now + 120_000) / 1_000) * 1_000, crates }], all - toDock, toDock, smaller, book.whyNotOrder(cart, total),
    ])
    buttons(page.can)
    // ME-24: in sala non c'è, nemmeno ancora da montare, un arredo in cui sta. ME-111, SO-13: di buste, o di merce, non ce n'è da nessuna parte
    const ordered = cart.map(({ product }) => product), have = [...Object.keys(book.bought), ...ordered], after1 = book.balance - total
    const lacking = ordered.filter((product) => !book.pieces.some((piece) => !isRack(piece) && fitsIn(piece.model, product) > 0))
    const short = total > book.balance && !book.lastBags(cart) ? null : !book.pieces.some(({ model }) => model === CHECKOUT) && after1 < 60_000 ? 'checkout'
      : have.every((product) => product === BAGS) && after1 < 860 ? 'goods' : !have.includes(BAGS) && after1 < 700 ? 'bags' : null
    same('cart', [page.lacking, page.withoutBags, page.short], [
      lacking.map((product) => ({ product, category: product === BAGS ? 'checkouts' : PRODUCTS[product].keeps === 'cold' ? 'refrigeration' : 'shelving' })), !have.includes(BAGS), short,
    ])
  }
  if (some) {
    const piece = book.get(some.id), page = read<AssignPage | null>({ page: 'assign', of: piece.id, shelves: some.shelves })
    if (piece.stage !== 'ready') { assert.equal(page, null); return }
    assert.ok(page)
    const given = new Set(book.pieces.filter((other) => isRack(other) === isRack(piece)).flatMap(({ shelves }) => shelves.map(({ label }) => label)))
    const why = (product: CatalogId): Reason | null => book.whyNotLabel(piece.id, some.shelves, product)
    // una cassa tiene solo le sue buste, e in sala le buste non stanno altrove: di loro non si parla (ME-112)
    const isSpoken = (product: CatalogId): boolean => why(product)?.code !== 'impossible'
    same('assign', byName(page.choices), byName(products.filter((product) => why(product) === null).map((product) => {
      const { dock, stockroom, carried, coming } = where(product), isPlaced = given.has(product)
      return { product, waiting: isPlaced ? 0 : dock + stockroom + carried, arriving: isPlaced ? 0 : coming, holds: some.shelves.length * fitsIn(piece.model, product) }
    })))
    same('assign', byName(page.unfit), byName(products.filter((product) => why(product) !== null && isSpoken(product)).map((product) => ({ product, why: why(product)! }))))
    // sempre nell'ordine del catalogo, anche se di qualcuno c'è già della merce (SC-61)
    same('assign', page.choices.map(({ product }) => product), Object.keys(PRODUCTS).filter((product) => page.choices.some((one) => one.product === product)))
    for (const { why: reason } of page.unfit) told('Assegna prodotto', reason)
    buttons(page.can)
    const theirs = new Set(some.shelves.map((shelf) => piece.shelves[shelf - 1].label))
    same('assign', page.can.free, piece.model === CHECKOUT || (theirs.size === 1 && theirs.has(null)) ? HIDDEN : book.whyNotLabel(piece.id, some.shelves, null))
  }
}
