// Dove può stare la merce, in sala CA-12 e in magazzino CA-13, e quanti pezzi ce ne stanno. Le stesse funzioni per le regole, il tablet,
// la mappa piatta e i controlli del catalogo.
import type { CatalogId } from '../shared/basics'
import type { FurnitureModel, GoodsModel, Measures, ShapeModel } from '../shared/catalog'
import type { Reason } from '../shared/reasons'

/** I reparti che in sala stanno anche in un arredo freddo, senza averne bisogno (ME-18). */
const WELCOME_IN_COLD: readonly (CatalogId | null)[] = ['dept-drinks', 'dept-fruit', 'dept-vegetables']

/** In sala contano la forma e l'altezza; in magazzino no (ME-19). */
const inShop = ({ category }: FurnitureModel): boolean => category !== 'stockroom'

/** Quanto è grande davvero un pezzo: le sue misure, o quelle della sua forma (CA-27). */
export const measuresOf = (goods: GoodsModel, shape: ShapeModel): Measures => (goods.department === null ? undefined : goods.data.measures) ?? shape.measures

/** Il primo motivo per cui non ci può stare, nell'ordine di ME-102. Se ci può stare, `null`. */
export function misfitOf(model: FurnitureModel, goods: GoodsModel, shape: ShapeModel): Reason | null {
  const { keeps } = model
  // il ripiano di una cassa è dei materiali, e in sala i materiali stanno solo lì (ME-112)
  if (keeps === null || (inShop(model) && (model.category === 'checkouts') !== (goods.department === null))) return { code: 'impossible' }
  if (inShop(model) && !shape.fitsIn.includes(model.id)) return { code: 'shelf.wrongShape', product: goods.id }
  if (goods.keeps !== 'normal') {
    if (goods.keeps !== keeps) return { code: 'shelf.needs', keeps: goods.keeps }
  } else if (keeps !== 'normal' && !(inShop(model) && keeps === 'cold' && WELCOME_IN_COLD.includes(goods.department))) {
    return { code: 'shelf.only', keeps }
  }
  if (goods.size > model.space) return { code: 'shelf.tooBig' }
  const [, , height] = measuresOf(goods, shape)
  if (inShop(model) && model.data.clearance !== undefined && height > model.data.clearance) return { code: 'shelf.tooTall' }
  return null
}

/** Quanti pezzi stanno in un ripiano o in un modulo (ME-15): in sala di un ingombrante uno solo (ME-88). Se può starci lo dice `misfitOf`. */
export function holds(model: FurnitureModel, goods: GoodsModel): number {
  const units = Math.floor(model.space / goods.size)
  return goods.department !== null && goods.carried === 'bulky' && inShop(model) ? Math.min(units, 1) : units
}
