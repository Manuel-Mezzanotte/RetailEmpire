// La porta del catalogo: le voci dei CSV e i numeri dei capitoli (docs/TECNICA.md, 4).
import type { CatalogId } from '../shared/basics'
import type { Entry, FurnitureModel, GoodsModel, Measures, Names } from '../shared/catalog'
import type { Reason } from '../shared/reasons'
import { measuresOf as measuresWith, misfitOf } from './fits'
import { DEPARTMENTS, FURNITURE, PRODUCTS, ROLES, SHAPES, STRUCTURE, SUPPLIES, TREE_NODES } from './generated/catalog'

export { isBuilt } from './built'
export { holds } from './fits'
/** Gli elenchi, sempre in ordine di `id`: chi li scorre trova lo stesso ordine in ogni browser e dopo ogni ritocco dei CSV. */
export { CATALOG_FINGERPRINT, DEPARTMENTS, FURNITURE, PRODUCTS, ROLES, SHAPES, STRUCTURE, SUPPLIES, TREE_NODES } from './generated/catalog'
/** Lo stesso elenco com'è scritto nel CSV, per una pagina che lo mostra: le cose simili stanno vicine, nelle due lingue (SC-77). */
export const asWritten = <E extends Entry>(entries: readonly E[]): E[] => entries.toSorted((a, b) => a.line - b.line)
export * from './numbers/building'
export * from './numbers/checkout'
export * from './numbers/customers'
export * from './numbers/game'
export * from './numbers/goods'
export * from './numbers/growth'
export * from './numbers/limits'
export * from './numbers/money'
export * from './numbers/names'
export * from './numbers/neighbourhood'
export * from './numbers/notices'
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
/** Un prodotto o un materiale: per chi ordina, porta o posa un collo, che in questo sono uguali (ME-111). */
export const getGoods = /* @__PURE__ */ finder<GoodsModel>('un prodotto, o di un materiale', [...PRODUCTS, ...SUPPLIES])
export const getShape = /* @__PURE__ */ finder('una forma', SHAPES)
export const getDepartment = /* @__PURE__ */ finder('un reparto', DEPARTMENTS)
export const getStructure = /* @__PURE__ */ finder('un pezzo di struttura, o di un terreno', STRUCTURE)
export const getTreeNode = /* @__PURE__ */ finder('un nodo dell’albero', TREE_NODES)
export const getRole = /* @__PURE__ */ finder('un ruolo', ROLES)

const getNamed = /* @__PURE__ */ finder<Entry>('una voce', [...FURNITURE, ...PRODUCTS, ...SUPPLIES, ...STRUCTURE, ...SHAPES, ...DEPARTMENTS])
/** Il nome nelle due lingue di un arredo, un prodotto, un materiale, un pezzo di struttura, una forma o un reparto. */
export const nameOf = (id: CatalogId): Names => getNamed(id).name

/** Quanto è grande davvero un pezzo, in millimetri (CA-27). */
export const measuresOf = (goods: GoodsModel): Measures => measuresWith(goods, getShape(goods.shape))
/** Perché un prodotto o un materiale non può stare in un arredo: il primo motivo, nell'ordine di ME-102. Se ci può stare, `null`. */
export const misfit = (model: FurnitureModel, goods: GoodsModel): Reason | null => misfitOf(model, goods, getShape(goods.shape))
/** Se ci può stare: in sala CA-12, in magazzino CA-13. */
export const fits = (model: FurnitureModel, goods: GoodsModel): boolean => misfit(model, goods) === null
