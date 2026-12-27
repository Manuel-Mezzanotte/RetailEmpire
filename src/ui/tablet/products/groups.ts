// Le voci a sinistra in «Ordina» (SC-77): i reparti, e «Materiali».
import { getGoods, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { tablet, type Language } from '@/text'

/** Un materiale non ha un reparto: per lui le regole dicono questo (src/shared/pages/order.ts). */
export const SUPPLIES = 'supplies'

/** Sotto quale voce si trova un prodotto. */
export const groupOf = (product: CatalogId): string => getGoods(product).department ?? SUPPLIES
export const groupName = (group: string, language: Language): string => (group === SUPPLIES ? tablet[language].products.words.supplies : nameOf(group)[language])
