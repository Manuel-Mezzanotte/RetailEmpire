// La porta del catalogo: le voci dei CSV e i numeri dei capitoli (docs/TECNICA.md, 4).
import type { CatalogId } from '../shared/basics'
import type { Entry, FurnitureModel, Names, ProductModel } from '../shared/catalog'
import type { Reason } from '../shared/reasons'
import { misfitOf } from './fits'
import { DEPARTMENTS, FURNITURE, PRODUCTS, ROLES, SHAPES, STRUCTURE, TREE_NODES } from './generated/catalog'

export { holds } from './fits'
/** Gli elenchi, sempre in ordine di `id`: chi li scorre trova lo stesso ordine in ogni browser e dopo ogni ritocco dei CSV. */
export { CATALOG_FINGERPRINT, DEPARTMENTS, FURNITURE, PRODUCTS, ROLES, SHAPES, STRUCTURE, TREE_NODES } from './generated/catalog'
export * from './numbers/building'
export * from './numbers/game'
export * from './numbers/growth'
export * from './numbers/limits'
export * from './numbers/money'
export * from './numbers/names'
export * from './numbers/time'

/** Una voce dal suo `id`. Se non c'è è un difetto di chi chiede, e ci si ferma lì. */
function finder<E extends Entry>(what: string, entries: readonly E[]): (id: CatalogId) => E {
  const byId = new Map(entries.map((entry) => [entry.id, entry]))
  return (id) => {
    const entry = byId.get(id)
    if (!entry) throw new Error(`catalogo: «${id}» non è l'id di ${what}`)
    return entry
  }
}
export const getFurniture = /* @__PURE__ */ finder('un arredo', FURNITURE)
export const getProduct = /* @__PURE__ */ finder('un prodotto', PRODUCTS)
export const getShape = /* @__PURE__ */ finder('una forma', SHAPES)
export const getDepartment = /* @__PURE__ */ finder('un reparto', DEPARTMENTS)
export const getStructure = /* @__PURE__ */ finder('un pezzo di struttura, o di un terreno', STRUCTURE)
export const getTreeNode = /* @__PURE__ */ finder('un nodo dell’albero', TREE_NODES)
export const getRole = /* @__PURE__ */ finder('un ruolo', ROLES)

const getNamed = /* @__PURE__ */ finder<Entry>('una voce', [...FURNITURE, ...PRODUCTS, ...STRUCTURE, ...SHAPES, ...DEPARTMENTS])
/** Il nome nelle due lingue di un arredo, un prodotto, un pezzo di struttura, una forma o un reparto. */
export const nameOf = (id: CatalogId): Names => getNamed(id).name

/** Perché un prodotto non può stare in un arredo: il primo motivo, nell'ordine di ME-102. Se ci può stare, `null`. */
export const misfit = (model: FurnitureModel, product: ProductModel): Reason | null => misfitOf(model, product, getShape(product.shape))
/** Se un prodotto può stare in un arredo: in sala CA-12, in magazzino CA-13. */
export const fits = (model: FurnitureModel, product: ProductModel): boolean => misfit(model, product) === null
