// Dove può stare un prodotto: in sala CA-12, in magazzino CA-13. Una funzione sola per le regole, il tablet e i controlli del catalogo.
import type { CatalogId } from '../shared/basics'
import type { FurnitureModel, ProductModel, ShapeModel } from '../shared/catalog'
import type { Reason } from '../shared/reasons'

/** I reparti che in sala stanno anche in un arredo freddo, senza averne bisogno (ME-18). */
const WELCOME_IN_COLD: readonly CatalogId[] = ['dept-drinks', 'dept-fruit', 'dept-vegetables']

/** Il primo motivo per cui non ci può stare, nell'ordine di ME-102. Se ci può stare, `null`. */
export function misfitOf(model: FurnitureModel, product: ProductModel, shape: ShapeModel): Reason | null {
  const { keeps } = model
  if (keeps === null) return { code: 'impossible' }
  // in magazzino forma e altezza non contano (ME-19)
  const onSale = model.category !== 'stockroom'
  if (onSale && !shape.fitsIn.includes(model.id)) return { code: 'shelf.wrongShape', product: product.id }
  if (product.keeps !== 'normal') {
    if (product.keeps !== keeps) return { code: 'shelf.needs', keeps: product.keeps }
  } else if (keeps !== 'normal' && !(onSale && keeps === 'cold' && WELCOME_IN_COLD.includes(product.department))) {
    return { code: 'shelf.only', keeps }
  }
  if (product.size > model.space) return { code: 'shelf.tooBig' }
  const [, , height] = product.data.measures ?? shape.measures
  if (onSale && model.data.clearance !== undefined && height > model.data.clearance) return { code: 'shelf.tooTall' }
  return null
}
