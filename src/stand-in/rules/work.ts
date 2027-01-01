// I lavori che il giocatore dà al proprietario (PA-31, SC-58): andare, montare, rifornire, riportare indietro, sistemare lo scarico. Un
// gesto alla volta: lasciato a metà non sposta niente (ME-04), e fra un gesto e l'altro si riguarda com'è il negozio.
//
// Ogni passo rende `true` se il lavoro va avanti, `false` se finisce lì: il giocatore ha chiesto altro, o non c'è più strada (PA-38).
import { START_PLAN, STEP, WALK_CELL, WHOLE, getFurniture, getGoods, minutes } from '../../catalog'
import { cellCenter } from '../../shared/basics'
import type { CatalogId, Cell, Id, Slot, Time } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import { ACTION, type Action } from '../../shared/frame'
import type { Reason } from '../../shared/reasons'
import { cellsAround, cellsOf, shelfSpot, type Spot } from './plan'
import { OWNER, holdsOf, isCheckout, same, type FakeShop, type Piece, type Script, type ShelfPlace } from './shop'
import { Stores, inBack, sourceOf, type Where } from './stores'

export type Job = OwnerWork | { readonly kind: 'go'; readonly to: Cell } | { readonly kind: 'stop' }
type About = Parameters<FakeShop['show']>[4]

const IMPOSSIBLE: Reason = { code: 'impossible' }

// ---------------------------------------------------------------- si può? Lo stesso motivo spegne il pulsante e rifiuta il comando

/** Sopra c'è ancora la merce di prima: per portare quella del cartellino, prima va riportata indietro (ME-50). */
const isOld = ({ label, product, units }: ShelfPlace): boolean => label !== null && units > 0 && product !== label
const hasRoom = (shelf: ShelfPlace): boolean => shelf.label !== null && (isOld(shelf) || shelf.units < shelf.holds)
const count = (shelves: readonly ShelfPlace[]): number => shelves.reduce((sum, { units }) => sum + units, 0)

/** Quanti pezzi, tolti da un ripiano, troverebbero un posto. Ciò che è in viaggio e ciò che il proprietario ha in mano il loro lo hanno già (ME-33). */
function placeFor(shop: FakeShop, product: CatalogId, units: number): number {
  const stores = Stores.later(shop), { goods } = shop.person(OWNER)
  if (goods.length) stores.put(goods[0], goods.length)
  return units - stores.put(product, units).left
}
const canClear = (shop: FakeShop, { product, units }: ShelfPlace): boolean => product !== null && placeFor(shop, product, units) > 0
/** I ripiani in cui adesso si può portare la merce del loro cartellino. */
const openNow = (shop: FakeShop, shelves: readonly ShelfPlace[]): readonly ShelfPlace[] => shelves.filter((one) => hasRoom(one) && (!isOld(one) || canClear(shop, one)))

/** Vale per un ripiano, per un arredo intero e per un prodotto (ME-53): basta che uno dei ripiani si possa rifornire. */
export function whyNotRestock(shop: FakeShop, shelves: readonly ShelfPlace[]): Reason | null {
  const labelled = shelves.filter(({ label }) => label !== null), open = labelled.filter(hasRoom)
  if (!labelled.length) return IMPOSSIBLE
  if (!open.length) return { code: 'restock.full' }
  const ready = open.filter(({ label }) => label !== null && inBack(shop, label) > 0)
  if (ready.length) return openNow(shop, ready).length ? null : { code: 'takeBack.noRoom', units: count(ready) }
  const product = open[0].label ?? '', arrives = shop.deliveries.find(({ goods, waits }) => !waits && goods.some((one) => one.product === product))?.arrives
  return { code: 'restock.nothing', product, ...(arrives === undefined ? {} : { arrives }) }
}
export function whyNotTakeBack(shop: FakeShop, shelves: readonly ShelfPlace[]): Reason | null {
  const full = shelves.filter(({ units }) => units > 0)
  if (!full.length) return { code: 'takeBack.nothing' }
  return full.some((one) => canClear(shop, one)) ? null : { code: 'takeBack.noRoom', units: count(full) }
}
export function whyNotStore(shop: FakeShop): Reason | null {
  const crates = shop.dock.filter((crate) => crate !== null)
  if (!crates.length) return { code: 'store.nothing' }
  return nextInside(shop) === null ? { code: 'takeBack.noRoom', units: crates.reduce((sum, { units }) => sum + units, 0) } : null
}
function whyNotPutBack(shop: FakeShop): Reason | null {
  const { goods } = shop.person(OWNER)
  if (!goods.length) return { code: 'putBack.nothing' }
  return Stores.of(shop).put(goods[0], goods.length).first ? null : { code: 'takeBack.noRoom', units: goods.length }
}

export function whyNot(shop: FakeShop, work: OwnerWork): Reason | null {
  switch (work.kind) {
    case 'build': {
      const piece = shop.byId(work.furniture)
      if (!piece) return { code: 'gone' }
      return piece.look.state !== 'parcel' ? IMPOSSIBLE : buildingSpot(shop, piece) ? null : { code: 'walk.noWay' }
    }
    case 'restock':
    case 'takeBack': {
      if (!shop.byId(work.furniture)) return { code: 'gone' }
      const shelves = chosen(shop, work)
      if (!shelves.length) return IMPOSSIBLE
      return work.kind === 'restock' ? whyNotRestock(shop, shelves) : whyNotTakeBack(shop, shelves)
    }
    case 'restockProduct': return whyNotRestock(shop, chosen(shop, work))
    case 'putBack': return whyNotPutBack(shop)
    case 'store': return whyNotStore(shop)
    case 'serve': return shop.byId(work.station)?.slot === shop.checkout ? null : IMPOSSIBLE
  }
}

/** I ripiani di cui parla un lavoro, come sono adesso. Le buste di una cassa si rimettono, ma non si riportano indietro (ME-112). */
function chosen(shop: FakeShop, work: Extract<OwnerWork, { kind: 'restock' | 'takeBack' | 'restockProduct' }>): readonly ShelfPlace[] {
  const all = shop.shelves(OWNER)
  if (work.kind === 'restockProduct') return all.filter(({ label }) => label === work.product)
  const piece = shop.byId(work.furniture)
  if (!piece || (work.kind === 'takeBack' && isCheckout(piece.look.model))) return []
  return all.filter(({ slot, shelf }) => slot === piece.slot && work.shelves.includes(shelf))
}
/** Se il proprietario sta già portando quella merce, in tutto il negozio o a quell'arredo, e la merce c'è (regole.md, 10). */
export function isBringing(shop: FakeShop, product: CatalogId, slot?: Slot): boolean {
  const { work } = shop
  if (work?.kind !== 'restock' && work?.kind !== 'restockProduct') return false
  return inBack(shop, product) > 0 && chosen(shop, work).some((one) => one.label === product && (slot === undefined || one.slot === slot))
}

// ---------------------------------------------------------------- i gesti

/** Un gesto che il giocatore può interrompere. `still` dice se ha ancora senso farlo. Rende `true` se è arrivato in fondo. */
function* gesture(shop: FakeShop, action: Action, lasts: Time, { look }: Spot, what: About, still: () => boolean): Script<boolean> {
  shop.show(OWNER, action, lasts, look, what)
  for (let left = lasts; left > 0; left -= STEP) {
    if (shop.asked || !still()) return false
    yield Math.min(STEP, left)
  }
  return still()
}
const isAt = (spot: Spot | null, { stand }: Spot): boolean => spot !== null && same(spot.stand, stand)
/**
 * Va dove si usa una cosa; `find` dice da dove, adesso. `again`: intanto è cambiata, e chi l'ha chiesto rifà i conti (ME-66, CO-64).
 * `stop`: il giocatore ha chiesto altro, o non c'è strada.
 */
function* reach(shop: FakeShop, find: () => Spot | null): Script<{ readonly how: 'there'; readonly spot: Spot } | { readonly how: 'again' } | { readonly how: 'stop' }> {
  const spot = find()
  if (!spot) return { how: 'stop' }
  const arrived = yield* shop.walk(OWNER, spot.stand, WALK_CELL, () => shop.asked !== null), now = find()
  if (shop.asked) return { how: 'stop' }
  if (!now || !isAt(now, spot)) return { how: 'again' }
  return arrived ? { how: 'there', spot: now } : { how: 'stop' }
}
/** Di certe caselle, quella più vicina al proprietario; `null` se non arriva a nessuna. */
function nearest(shop: FakeShop, cells: readonly Cell[]): Cell | null {
  const me = shop.person(OWNER), far = (cell: Cell): number => (same(me.cell, cell) ? 0 : shop.wayFor(me, cell)?.length ?? Infinity)
  const [first] = cells.map((cell) => ({ cell, steps: far(cell) })).toSorted((a, b) => a.steps - b.steps)
  return first && first.steps < Infinity ? first.cell : null
}

/** Da dove si prende o si posa un collo: davanti a quel modulo, o accanto a quel posto dello scarico (ME-104). `null` se l'arredo non c'è più. */
function spotOf(shop: FakeShop, where: Where): Spot | null {
  if ('slot' in where) {
    const piece = shop.pieces.get(where.slot)
    return piece ? shelfSpot(piece.look.place, getFurniture(piece.look.model), where.shelf, OWNER) : null
  }
  const stand = nearest(shop, cellsAround([START_PLAN.crates[where.dock]]))
  return stand && { stand, look: cellCenter(START_PLAN.crates[where.dock]) }
}
/** Con il modulo, la mano arriva alla sua altezza; allo scarico il collo è a terra, in uno dei sei posti. */
const crateAt = (where: Where, units: number, puts: boolean): About => ({ ...('slot' in where ? { furniture: where.slot, shelf: where.shelf } : { shelf: where.dock + 1 }), units, puts })
/** Quanti pezzi di un prodotto ci sono lì, e quanti ce ne starebbero in tutto: nessuno, se c'è già un altro prodotto. */
function goodsAt(shop: FakeShop, where: Where, product: CatalogId): { readonly units: number; readonly holds: number } {
  const here = 'slot' in where ? shop.piece(where.slot).look.shelves[where.shelf - 1] : shop.dock[where.dock]
  if (here?.units && here.product !== product) return { units: 0, holds: 0 }
  return { units: here?.units ?? 0, holds: 'slot' in where ? holdsOf(getFurniture(shop.piece(where.slot).look.model), product) : getGoods(product).crate }
}
function setGoods(shop: FakeShop, where: Where, product: CatalogId, units: number): void {
  if ('slot' in where) shop.setShelf(where, { product, units }, OWNER)
  else shop.setDock(shop.dock.with(where.dock, units ? { product, units } : null), OWNER)
}
/** Ciò che ha in mano: sempre un prodotto solo (ME-59). */
function carry(shop: FakeShop, product: CatalogId, units: number): void {
  const { crate } = getGoods(product)
  shop.person(OWNER).goods = Array.from({ length: units }, () => product)
  shop.hold(OWNER, units ? { what: 'crate', products: [product], fill: units > crate / 2 ? 3 : units > crate / 4 ? 2 : 1 } : null)
}

/** Prende fino a `most` pezzi da un posto del retro. */
function* pickUp(shop: FakeShop, from: Where, product: CatalogId, most: number): Script<boolean> {
  const find = (): Spot | null => spotOf(shop, from), at = yield* reach(shop, find)
  if (at.how !== 'there') return at.how === 'again'
  if (!(yield* gesture(shop, ACTION.crate, minutes(1), at.spot, crateAt(from, most, false), () => isAt(find(), at.spot)))) return !shop.asked
  const { units: there } = goodsAt(shop, from, product), units = Math.min(most, there)
  if (units) {
    setGoods(shop, from, product, there - units)
    carry(shop, product, shop.person(OWNER).goods.length + units)
  }
  return true
}
/** Posa ciò che ha in mano dove c'è posto: in un modulo, se no allo scarico (ME-40). Se non ce n'è da nessuna parte gli resta in mano. */
function* putDown(shop: FakeShop): Script<boolean> {
  const me = shop.person(OWNER)
  while (me.goods.length) {
    const [product] = me.goods, { first } = Stores.of(shop).put(product, me.goods.length)
    if (!first) return false
    const find = (): Spot | null => spotOf(shop, first), at = yield* reach(shop, find)
    if (at.how === 'stop') return false
    if (at.how === 'again') continue
    const isDone = yield* gesture(shop, ACTION.crate, minutes(1), at.spot, crateAt(first, me.goods.length, true), () => isAt(find(), at.spot))
    if (shop.asked && !isDone) return false
    if (!isDone) continue
    // intanto lì può essere arrivata altra merce: ciò che non ci sta va in un altro posto
    const { units: there, holds } = goodsAt(shop, first, product), units = Math.min(me.goods.length, holds - there)
    if (units <= 0) continue
    setGoods(shop, first, product, there + units)
    carry(shop, product, me.goods.length - units)
  }
  return true
}

/** Un'anta che gira vuole un minuto e mezzo in più, sia per sistemare sia per riportare indietro (ME-63). */
const doorTime = ({ swing }: ShelfPlace): number => (swing ? 1.5 : 0)
const shelfTime = (product: CatalogId, units: number, at: ShelfPlace): Time => minutes(Math.ceil((units * getGoods(product).size) / 500) + 0.5 + doorTime(at))
/** Riempie un ripiano con ciò che ha in mano. Se intanto è cambiato non sposta niente (ME-66). */
function* fill(shop: FakeShop, at: ShelfPlace): Script<boolean> {
  const me = shop.person(OWNER), [product] = me.goods
  /** Il ripiano com'è adesso, se vuole ancora ciò che ha in mano. */
  const now = (): ShelfPlace | undefined => { const there = shop.recheck(at, OWNER); return there?.label === product && hasRoom(there) && !isOld(there) ? there : undefined }
  const { how } = yield* reach(shop, () => shop.recheck(at, OWNER)?.spot ?? null)
  if (how !== 'there') return how === 'again'
  const there = now()
  if (!there) return true
  const units = Math.min(me.goods.length, there.holds - there.units), what = { furniture: at.slot, shelf: at.shelf, units, puts: true }
  if (!(yield* gesture(shop, ACTION.stock, shelfTime(product, units, at), at.spot, what, () => now() !== undefined))) return !shop.asked
  carry(shop, product, me.goods.length - shop.moveUnits(at, product, units, OWNER))
  return true
}
/** Prende da un ripiano un collo di pezzi, al massimo quelli che poi trovano un posto. Finché non li ha presi si possono ancora comprare (ME-51). */
function* clear(shop: FakeShop, at: ShelfPlace): Script<boolean> {
  const now = (): ShelfPlace | undefined => shop.recheck(at, OWNER), { how } = yield* reach(shop, () => now()?.spot ?? null)
  if (how !== 'there') return how === 'again'
  const there = now(), product = there?.product
  const units = there && product ? placeFor(shop, product, Math.min(there.units, getGoods(product).crate)) : 0
  if (!product || !units) return true
  // è il «prendere» di ME-63: lo stesso gesto con cui si alza un collo
  if (!(yield* gesture(shop, ACTION.crate, minutes(1 + doorTime(at)), at.spot, { furniture: at.slot, shelf: at.shelf, units }, () => now()?.product === product))) return !shop.asked
  carry(shop, product, shop.moveUnits(at, product, -units, OWNER))
  return true
}

// ---------------------------------------------------------------- i lavori

/** Il più vuoto in proporzione; a parità quello comprato prima, dall'alto (ME-57). */
export function emptiest(shelves: readonly ShelfPlace[]): ShelfPlace | undefined {
  const full = (one: ShelfPlace): number => (isOld(one) ? 0 : one.units / one.holds)
  return shelves.toSorted((a, b) => full(a) - full(b))[0]
}
/** Il prossimo ripiano da rifornire, e quanto manca in tutto a quelli del suo prodotto. */
function nextToFill(shop: FakeShop, shelves: readonly ShelfPlace[]): { readonly at: ShelfPlace; readonly product: CatalogId; readonly missing: number } | null {
  const open = openNow(shop, shelves), at = emptiest(open.filter(({ label }) => label !== null && inBack(shop, label) > 0))
  if (!at?.label) return null
  return { at, product: at.label, missing: open.filter(({ label }) => label === at.label).reduce((sum, one) => sum + one.holds - (isOld(one) ? 0 : one.units), 0) }
}
/** Un viaggio dopo l'altro, un collo per volta, finché c'è posto e c'è merce: a ogni viaggio si riguarda (ME-54, ME-58). */
function* restock(shop: FakeShop, wanted: () => readonly ShelfPlace[], trips: number): Script {
  const me = shop.person(OWNER)
  for (let left = trips; ;) {
    if (me.goods.length) {
      // ciò che ha in mano e qui non serve va prima rimesso a posto (ME-65, ME-66)
      const at = emptiest(wanted().filter((one) => one.label === me.goods[0] && hasRoom(one) && !isOld(one)))
      if (!(yield* (at ? fill(shop, at) : putDown(shop)))) return
      continue
    }
    const next = nextToFill(shop, wanted()), from = next && sourceOf(shop, next.product)
    if (!next || !from) return
    shop.trip = next.product
    if (isOld(next.at)) {
      if (!(yield* clear(shop, next.at))) return
    } else if (left-- <= 0 || !(yield* pickUp(shop, from, next.product, Math.min(getGoods(next.product).crate, next.missing)))) return
  }
}
function* takeBack(shop: FakeShop, wanted: () => readonly ShelfPlace[]): Script {
  while (yield* putDown(shop)) {
    const next = wanted().find((one) => canClear(shop, one))
    if (!next) return
    shop.trip = next.product
    if (!(yield* clear(shop, next))) return
  }
}
/** Il primo collo dello scarico che entra in un modulo, anche solo in parte. */
function nextInside(shop: FakeShop): number | null {
  const place = shop.dock.findIndex((crate) => crate !== null && Stores.of(shop).roomInside(crate.product, crate.units) > 0)
  return place < 0 ? null : place
}
function* store(shop: FakeShop, trips: number): Script {
  for (let left = trips; yield* putDown(shop); left--) {
    const dock = nextInside(shop), crate = dock === null ? null : shop.dock[dock]
    if (dock === null || !crate || left <= 0) return
    shop.trip = crate.product
    if (!(yield* pickUp(shop, { dock }, crate.product, Stores.of(shop).roomInside(crate.product, crate.units)))) return
  }
}

/** Da dove si monta un pacco: la casella più vicina fra quelle accanto (PA-117), guardandone il centro. */
function buildingSpot(shop: FakeShop, { look: { place, model } }: Piece): Spot | null {
  const cells = cellsOf(place, getFurniture(model)), stand = nearest(shop, cellsAround(cells)), points = cells.map(cellCenter)
  const x = points.reduce((sum, point) => sum + point.x, 0) / points.length, z = points.reduce((sum, point) => sum + point.z, 0) / points.length
  return stand && { stand, look: { x, z } }
}
/** Quanto è montato dopo una parte del gesto che lo finirebbe. */
const grown = (built: number, passed: Time, lasts: Time): number => Math.min(WHOLE - 1, Math.floor(built + ((WHOLE - built) * passed) / lasts))
/** Quanto è già montato un pacco, anche mentre ci si lavora: nel messaggio lo si dice solo quando qualcuno si ferma (formati.md, 4). */
export function builtSoFar(shop: FakeShop, { slot, look: { built = 0 } }: Piece): number {
  const { action, furniture, start, end } = shop.person(OWNER).doing
  return action !== ACTION.build || furniture !== slot || end <= shop.now ? built : grown(built, shop.now - start, end - start)
}
/** Quanto manca, in minuti di chi lavora al 100% come il proprietario (CO-61). */
export const leftToBuild = (model: CatalogId, built: number): Time => (minutes(getFurniture(model).buildMinutes) * (WHOLE - built)) / WHOLE
/** Il montaggio riprende da dov'era (PA-33). Se intanto il pacco si sposta lo raggiunge, e continua (CO-64). */
function* build(shop: FakeShop, id: Id): Script {
  for (;;) {
    const piece = shop.byId(id)
    if (piece?.look.state !== 'parcel') return
    const { model, place, built = 0 } = piece.look, isStill = (): boolean => shop.byId(id) === piece
    const at = yield* reach(shop, () => (isStill() ? buildingSpot(shop, piece) : null))
    if (at.how === 'stop') return
    if (at.how === 'again' || piece.look.place !== place) continue
    const lasts = Math.max(STEP, Math.ceil(leftToBuild(model, built) / STEP) * STEP), since = shop.now
    const isDone = yield* gesture(shop, ACTION.build, lasts, at.spot, { furniture: piece.slot }, () => isStill() && piece.look.place === place)
    if (isDone) {
      const { number, shelves } = piece.look
      shop.change(piece, { id, model, number, place, state: 'ready', shelves })
      return shop.bell.ready(shop, piece)
    }
    if (isStill()) shop.change(piece, { ...piece.look, built: grown(built, shop.now - since, lasts) })
    if (shop.asked) return
  }
}

/** Fa un lavoro, dal principio alla fine o finché il giocatore non ne chiede un altro. `trips`: quanti colli va a prendere al massimo. */
export function* doJob(shop: FakeShop, job: Job, trips = Infinity): Script {
  switch (job.kind) {
    case 'stop': return
    case 'go': yield* shop.walk(OWNER, job.to, WALK_CELL, () => shop.asked !== null); return
    case 'serve': yield* reach(shop, () => shop.station); return
    case 'build': yield* build(shop, job.furniture); return
    case 'restock':
    case 'restockProduct': yield* restock(shop, () => chosen(shop, job), trips); return
    case 'takeBack': yield* takeBack(shop, () => chosen(shop, job)); return
    case 'putBack': yield* putDown(shop); return
    case 'store': yield* store(shop, trips)
  }
}

/** Il prodotto che un lavoro comincerà a portare: la scheda lo dice già prima del primo gesto. */
export function firstTrip(shop: FakeShop, job: Job): CatalogId | null {
  switch (job.kind) {
    case 'restock':
    case 'restockProduct': return nextToFill(shop, chosen(shop, job))?.product ?? null
    case 'takeBack': return chosen(shop, job).find((one) => canClear(shop, one))?.product ?? null
    case 'putBack': return shop.person(OWNER).goods[0] ?? null
    case 'store': { const place = nextInside(shop); return place === null ? null : shop.dock[place]?.product ?? null }
    default: return null
  }
}

/** Ciò che il proprietario fa da solo finché il giocatore non ordina e non dà lavori: svuota lo scarico, un collo per volta. */
export function ownIdea(shop: FakeShop): Job | null {
  const [carried] = shop.person(OWNER).goods as (CatalogId | undefined)[], shelves = shop.shelves(OWNER)
  if (carried !== undefined) return shelves.some((one) => one.label === carried && hasRoom(one) && !isOld(one)) ? { kind: 'restockProduct', product: carried } : { kind: 'putBack' }
  if (shop.line.length > 1) return null
  const crate = shop.dock.find((one) => one !== null && openNow(shop, shelves.filter(({ label }) => label === one.product)).length > 0)
  if (crate) return { kind: 'restockProduct', product: crate.product }
  return nextInside(shop) === null ? null : { kind: 'store' }
}
