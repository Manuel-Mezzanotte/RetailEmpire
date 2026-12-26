// Che cosa non va adesso (SC-131): una funzione per codice. Guarda e basta: chi confronta le risposte con gli avvisi aperti è notices.ts.
import { FEW_BAGS, PAPER_BAGS, fits, getFurniture, getGoods } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import { peopleAt } from '../checkout/line'
import { isUnserved } from '../checkout/serve'
import { inOrder } from '../goods/arrivals'
import { onDisplay, whereIs } from '../goods/count'
import { reservesOf, unitsFree } from '../goods/reserved'
import { racksOf } from '../goods/storage'
import { boardOf, settle } from '../goods/stow'
import { cratesAboard, isAboard } from '../goods/truck'
import { holdsBags, isDisplay } from '../plan/kinds'
import { named } from '../plan/names'
import type { FurnitureState, NoticeCode, NoticeFacts, RemedyState, State } from '../state'
import { isBringing } from '../tasks/restock'

/** Ciò che un avviso dice, e di che cosa: codice e cosa fanno un avviso solo (SC-125). */
export type Fact = { readonly [Code in NoticeCode]: { readonly code: Code } & NoticeFacts[Code] }[NoticeCode]

/** `finished`: i prodotti finiti, che servono anche alle icone. */
export function troublesOf(state: State, finished: ReadonlySet<CatalogId>): readonly Fact[] {
  const remedy = remedyFor(state), crowded = cratesLeft(state), aboard = cratesAboard(state)
  return [
    ...state.furniture.filter((piece) => isUnserved(state, piece)).map((piece): Fact => ({ code: 'checkout.unserved', about: piece.id, data: { furniture: named(piece), waiting: peopleAt(state, piece.id) } })),
    ...fewBags(state).map((piece): Fact => ({ code: 'checkout.bags', about: piece.id, data: { furniture: named(piece), units: bagsIn(piece), ...remedy(PAPER_BAGS, piece.id) } })),
    ...(hasNothingToSell(state) ? [{ code: 'shop.nothingToSell', about: null, data: {} } as const] : []),
    ...[...finished].map((product): Fact => ({ code: 'product.missing', about: product, data: remedy(product) })),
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
    const { atDock, inStockroom, carried } = where(product), next = inOrder(state).find(({ goods }) => goods.some((stack) => stack.product === product))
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
const fewBags = ({ furniture }: State): readonly FurnitureState[] => furniture.filter((piece) => isReady(piece) && holdsBags(piece.model) && bagsIn(piece) <= FEW_BAGS)
/** Le buste di una cassa. In un'isola, quelle del posto che ne ha di meno. */
export const bagsIn = ({ shelves }: FurnitureState): number => Math.min(...shelves.map(({ units }) => units))

/** Finché è chiuso e non c'è nemmeno un ripiano lo sa già chi gioca: non c'è ancora un negozio. */
function hasNothingToSell(state: State): boolean {
  const displays = displaysOf(state)
  return displays.every(({ shelves }) => shelves.every(({ units }) => units === 0)) && (displays.length > 0 || state.shop.state !== 'closed')
}

/** I prodotti finiti: un ripiano in sala ce l'hanno, e su nessuno c'è più un pezzo (SQ-156). */
export function finishedOf(state: State): ReadonlySet<CatalogId> {
  const shown = onDisplay(state), finished = new Set<CatalogId>()
  for (const { shelves } of displaysOf(state)) for (const { label } of shelves) if (label !== null && !shown.has(label)) finished.add(label)
  return finished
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
