// Le voci del catalogo che servono al negozio 3D. Il resto della cartella passa solo da qui.
import type { CatalogId } from '../shared/basics'
import type { FurnitureModel, ProductModel, ShapeModel, StructurePiece } from '../shared/catalog'

export interface Catalog {
  furniture(id: CatalogId): FurnitureModel | undefined
  product(id: CatalogId): ProductModel | undefined
  shape(id: CatalogId): ShapeModel | undefined
  piece(id: CatalogId): StructurePiece | undefined
}

/** Finché il catalogo non c'è, non si conosce nessuna voce: al posto di un arredo si vede una casella con il suo nome in codice. */
export const catalog: Catalog = {
  furniture: () => undefined,
  product: () => undefined,
  shape: () => undefined,
  piece: () => undefined,
}

/** Un arredo che il catalogo non conosce si disegna lo stesso, largo una casella: così si vede che manca. */
export function extentOf(from: Catalog, model: CatalogId): { readonly width: number; readonly depth: number } {
  return from.furniture(model) ?? { width: 1, depth: 1 }
}
