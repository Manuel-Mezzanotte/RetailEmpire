// «Vendi» (SC-62): quanto torna, dove va la merce e chi resta senza un posto (CO-71). I conti sono quelli del comando.
import { PERCENT, getFurniture } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { PageRequest } from '../../shared/pages'
import type { SaleGoods, SalePage } from '../../shared/pages/sale'
import { isOnly, resaleOf, resaleRate, whyNotSell } from '../commands/furniture-sell'
import { leavingOf } from '../goods/leaving'
import { sumOf } from '../goods/parts'
import { isStorage } from '../goods/storage'
import { holdsBags, isCheckout, isDisplay } from '../plan/kinds'
import { named } from '../plan/names'
import type { FurnitureState, State } from '../state'

export function sale(state: State, { of }: PageRequest): SalePage | null {
  const piece = state.furniture.find(({ id }) => id === of)
  if (!piece) return null
  return {
    page: 'sale', at: state.now, ...named(piece),
    value: resaleOf(piece), percent: piece.paid === 0 ? 0 : resaleRate(piece.model) / PERCENT,
    goods: goodsOf(state, piece), withoutShelf: withoutShelf(state, piece),
    last: isOnly(state, piece, isCheckout) ? 'checkout' : isOnly(state, piece, isDisplay) ? 'shelf' : null,             // CO-75
    can: { sell: whyNotSell(state, piece) },
  }
}

/** Dove va ciò che contiene, nell'ordine dei ripiani (CO-72). I pezzi che qualcuno ne ha già tolto non si contano: sono in mano sua. */
function goodsOf(state: State, piece: FurnitureState): readonly SaleGoods[] {
  const inside = leavingOf(state, piece).moves.filter(({ from }) => from.at !== 'carried')
  return [...new Set(piece.shelves.map(({ product }) => product))].flatMap((product) => {
    const its = inside.filter((move) => move.product === product), dock = sumOf(its.filter(({ to }) => to.at === 'atDock'))
    return product !== null && its.length > 0 ? [{ product, stockroom: sumOf(its) - dock, dock }] : []
  })
}

/**
 * I prodotti che dopo non hanno più un ripiano in sala, o un modulo. Di un ripiano rimasto senza cartellino conta ciò che si sta ancora
 * vendendo (ME-49); un modulo senza cartellino non era di nessuno (ME-39). Le buste stanno in ogni cassa (ME-112).
 */
function withoutShelf(state: State, piece: FurnitureState): readonly CatalogId[] {
  if (holdsBags(piece.model)) return []
  const isRack = ({ model }: FurnitureState): boolean => isStorage(getFurniture(model))
  const others = new Set(state.furniture.filter((other) => other !== piece && isRack(other) === isRack(piece)).flatMap(({ shelves }) => shelves.map(({ label }) => label)))
  const its = new Set(piece.shelves.map(({ label, product }) => label ?? (isRack(piece) ? null : product)))
  return [...its].filter((product) => product !== null).filter((product) => !others.has(product))
}
