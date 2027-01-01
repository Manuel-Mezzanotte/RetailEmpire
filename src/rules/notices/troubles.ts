// Che cosa non va adesso (SC-131): una funzione per codice. Guarda e basta: chi confronta le risposte con gli avvisi aperti è notices.ts.
import { FEW_BAGS, PAPER_BAGS, fits, getFurniture, getGoods } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import { isServed, peopleAt } from '../checkout/line'
import { isUnserved } from '../checkout/serve'
import { nextWith } from '../goods/arrivals'
import { onDisplay, wasOnSale, whereIs } from '../goods/count'
import { billOf, planOrder, whyNotPay } from '../goods/order'
import { canBuy } from '../growth/open'
import { reservesOf, unitsFree } from '../goods/reserved'
import { racksOf } from '../goods/storage'
import { boardOf, settle } from '../goods/stow'
import { cratesAboard, isAboard } from '../goods/truck'
import { holdsBags, isDisplay } from '../plan/kinds'
import { named } from '../plan/names'
import type { BagsRemedyState, FurnitureState, NoOrderState, NoticeCode, NoticeFacts, RemedyState, State, StopsState } from '../state'
import { isBringing } from '../tasks/restock'

/** Ciò che un avviso dice, e di che cosa: codice e cosa fanno un avviso solo (SC-125). */
export type Fact = { readonly [Code in NoticeCode]: { readonly code: Code } & NoticeFacts[Code] }[NoticeCode]

/** `finished`: i prodotti finiti, che servono anche alle icone. */
export function troublesOf(state: State, finished: ReadonlySet<CatalogId>): readonly Fact[] {
  const remedy = remedyFor(state), awaited = [...emptyOf(state)].some((product) => isComing(remedy(product))), crowded = cratesLeft(state), aboard = cratesAboard(state), missing = [...finished].map((product) => ({ product, then: remedy(product) }))
    // di ciò che non si può più ordinare non manca niente: è finito, e il ripiano aspetta un altro prodotto (decisione 83)
    .filter(({ product, then }) => then.then !== 'order' || canBuy(state, product))
  return [
    ...state.furniture.filter((piece) => isUnserved(state, piece)).map((piece): Fact => ({ code: 'checkout.unserved', about: piece.id, data: { furniture: named(piece), waiting: peopleAt(state, piece.id) } })),
    ...fewBags(state).map((piece): Fact => ({ code: 'checkout.bags', about: piece.id, data: { furniture: named(piece), units: bagsIn(piece), ...bagsFor(state, piece, remedy(PAPER_BAGS, piece.id)) } })),
    ...(hasNothingToSell(state) && !awaited ? [{ code: 'shop.nothingToSell', about: null, data: {} } as const] : []),
    ...missing.map(({ product, then }): Fact => ({ code: 'product.missing', about: product, data: then })),
    ...(crowded > 0 ? [{ code: 'stockroom.full', about: null, data: { crates: crowded } } as const] : []),
    ...(aboard > 0 ? [{ code: 'truck.holding', about: null, data: { crates: aboard } } as const] : []),
    ...state.furniture.filter(isParcel).map((piece): Fact => ({ code: 'parcel.arrived', about: piece.id, data: { furniture: named(piece) } })),
  ]
}

/**
 * Come si rimedia a una merce che manca: il primo che vale. Quella rimasta in mano a chi è stato interrotto si riprende con «Rifornisci»
 * (ME-65). Con `furniture` ci sta già pensando solo chi la porta lì.
 */
export function remedyFor(state: State): (product: CatalogId, furniture?: Id | null) => RemedyState {
  const where = whereIs(state)
  return (product, furniture = null) => {
    if (isBringing(state, product, furniture)) return { then: 'coming' }
    const { atDock, inStockroom, carried } = where(product), next = nextWith(state, product)
    if (atDock + inStockroom + carried > 0) return { then: 'restock' }
    if (!next) return { then: 'order' }
    return isAboard(next) ? { then: 'aboard' } : { then: 'arrives', at: next.arrives }
  }
}

const isReady = ({ state }: FurnitureState): boolean => state === 'ready'
export const isParcel = ({ state }: FurnitureState): boolean => state === 'parcel'
/** Gli arredi pronti che espongono merce da vendere. */
export const displaysOf = ({ furniture }: State): readonly FurnitureState[] => furniture.filter((piece) => isReady(piece) && isDisplay(piece.model))

/** Le casse a cui restano poche buste: ognuna conta le sue (ME-112). */
const fewBags = (state: State): readonly FurnitureState[] => checkoutsOf(state).filter((piece) => bagsIn(piece) <= FEW_BAGS)
/** Le casse pronte. */
export const checkoutsOf = ({ furniture }: State): readonly FurnitureState[] => furniture.filter((piece) => isReady(piece) && holdsBags(piece.model))
/** Se una cassa pronta ha almeno una busta: senza, il negozio non apre (PA-127). */
export const hasBags = (state: State): boolean => checkoutsOf(state).some((piece) => bagsIn(piece) > 0)
/** Le buste di una cassa. In un'isola, quelle del posto che ne ha di meno. */
export const bagsIn = ({ shelves }: FurnitureState): number => Math.min(...shelves.map(({ units }) => units))

/**
 * Se a una cassa senza buste resta solo da ordinarle, intanto si può servire a un'altra: quella che ne ha di più, a parità la prima comprata.
 * Non se il negozio è chiuso, perché non c'è nessuno da servire, e non se a una che le ha si serve già: allora è proprio ora di ordinare.
 */
function bagsFor(state: State, piece: FurnitureState, remedy: RemedyState): BagsRemedyState {
  const others = checkoutsOf(state).filter((one) => bagsIn(one) > 0)
  if (remedy.then !== 'order' || bagsIn(piece) > 0 || state.shop.state === 'closed' || others.length === 0 || others.some((one) => isServed(state, one))) {
    return { ...(remedy.then === 'order' ? orderable(state) : remedy), ...stopsOf(state, piece) }
  }
  return { then: 'serve', other: named(others.reduce((best, one) => (bagsIn(one) > bagsIn(best) ? one : best))) }
}
/** «Ordina un collo di buste» solo se l'ordine passerebbe: se no manca il posto, o mancano i soldi (SC-131). */
function orderable(state: State): RemedyState | NoOrderState {
  const crate = [{ product: PAPER_BAGS, crates: 1 }], why = whyNotPay(state, planOrder(state, crate), billOf(crate).total)
  if (why?.code === 'order.noRoom') return { then: 'makeRoom' }
  return why?.code === 'money.short' ? { then: 'tooPoor', missing: why.missing } : { then: 'order' }
}
/** Se di buste non ne ha più, chi aspetta lì; se no il negozio, che senza una busta in nessuna cassa non apre (CL-160, PA-127). */
function stopsOf(state: State, piece: FurnitureState): StopsState {
  if (bagsIn(piece) > 0) return {}
  const waiting = peopleAt(state, piece.id)
  if (waiting > 0) return { stops: 'customers', waiting }
  return state.shop.state !== 'open' && !hasBags(state) ? { stops: 'opening' } : {}
}

/** La merce ha già un prodotto assegnato e sta arrivando, o qualcuno la sta portando: da assegnare e da portare non c'è niente. */
const isComing = ({ then }: RemedyState): boolean => then === 'coming' || then === 'aboard' || then === 'arrives'
/** Prima del primo «Apri ora» il negozio si sta ancora preparando. Dopo, finché è chiuso e non c'è nemmeno un ripiano, lo sa già chi gioca. */
function hasNothingToSell(state: State): boolean {
  const displays = displaysOf(state)
  return state.shop.started && displays.every(({ shelves }) => shelves.every(({ units }) => units === 0)) && (displays.length > 0 || state.shop.state !== 'closed')
}

/** I prodotti con un ripiano in sala, e su nessuno c'è un pezzo (SQ-156). */
function emptyOf(state: State): ReadonlySet<CatalogId> {
  const shown = onDisplay(state), empty = new Set<CatalogId>()
  for (const { shelves } of displaysOf(state)) for (const { label } of shelves) if (label !== null && !shown.has(label)) empty.add(label)
  return empty
}
/** Quelli finiti. Uno che in sala non c'è mai stato non è finito: il suo ripiano aspetta ancora la prima merce (SC-131). */
export function finishedOf(state: State): ReadonlySet<CatalogId> {
  const wasThere = wasOnSale(state)
  return new Set([...emptyOf(state)].filter(wasThere))
}

/**
 * I colli rimasti allo scarico che uno scaffale del retro terrebbe, se ci fosse posto. Senza uno scaffale adatto non è il posto che manca;
 * e quelli che qualcuno sta andando a prendere non sono rimasti lì.
 */
function cratesLeft(state: State): number {
  const racks = racksOf(state).map(({ model }) => getFurniture(model)), board = boardOf(state).filter(({ stockroom }) => stockroom), reserves = reservesOf(state)
  return state.dock.filter((spot, crate) => {
    if (!spot || !racks.some((rack) => fits(rack, getGoods(spot.product)))) return false
    const from = { at: 'atDock', crate } as const, units = unitsFree(state, from, spot.product, reserves)
    return units > 0 && settle(board, [{ product: spot.product, units, from }]).left > 0
  }).length
}
