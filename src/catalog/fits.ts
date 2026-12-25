// Dove può stare un prodotto, in sala CA-12 e in magazzino CA-13, e quanti pezzi ce ne stanno. Le stesse funzioni per le regole, il tablet,
// la mappa piatta e i controlli del catalogo.
import type { CatalogId } from '../shared/basics'
import type { FurnitureModel, ProductModel, ShapeModel } from '../shared/catalog'
import type { Reason } from '../shared/reasons'

/** I reparti che in sala stanno anche in un arredo freddo, senza averne bisogno (ME-18). */
const WELCOME_IN_COLD: readonly CatalogId[] = ['dept-drinks', 'dept-fruit', 'dept-vegetables']

/** In sala contano la forma e l'altezza; in magazzino no (ME-19). */
const onSale = ({ category }: FurnitureModel): boolean => category !== 'stockroom'

/** Il primo motivo per cui non ci può stare, nell'ordine di ME-102. Se ci può stare, `null`. */
export function misfitOf(model: FurnitureModel, product: ProductModel, shape: ShapeModel): Reason | null {
  const { keeps } = model
  if (keeps === null) return { code: 'impossible' }
  if (onSale(model) && !shape.fitsIn.includes(model.id)) return { code: 'shelf.wrongShape', product: product.id }
  if (product.keeps !== 'normal') {
    if (product.keeps !== keeps) return { code: 'shelf.needs', keeps: product.keeps }
  } else if (keeps !== 'normal' && !(onSale(model) && keeps === 'cold' && WELCOME_IN_COLD.includes(product.department))) {
    return { code: 'shelf.only', keeps }
  }
  if (product.size > model.space) return { code: 'shelf.tooBig' }
  const [, , height] = product.data.measures ?? shape.measures
  if (onSale(model) && model.data.clearance !== undefined && height > model.data.clearance) return { code: 'shelf.tooTall' }
  return null
}

/** Quanti pezzi di un prodotto stanno in un ripiano o in un modulo (ME-15): in sala di un ingombrante uno solo (ME-88). Se può starci lo dice `misfitOf`. */
export function holds(model: FurnitureModel, product: ProductModel): number {
  const units = Math.floor(model.space / product.size)
  return product.carried === 'bulky' && onSale(model) ? Math.min(units, 1) : units
}
