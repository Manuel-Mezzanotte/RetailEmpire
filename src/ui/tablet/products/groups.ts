// I tasti in alto in «Ordina» (SC-77): i reparti, e «Materiali».
import { getGoods, nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { tablet, type Language } from '@/text'

/** Un materiale non ha un reparto: per lui le regole dicono questo (src/shared/pages/order.ts). */
export const SUPPLIES = 'supplies'

/** Sotto quale voce si trova un prodotto. */
export const groupOf = (product: CatalogId): string => getGoods(product).department ?? SUPPLIES
/** Il nome sul suo tasto, che è stretto. */
export const shortGroupName = (group: string, language: Language): string => {
  const { shortGroups } = tablet[language].products.words
  return group in shortGroups ? shortGroups[group as keyof typeof shortGroups] : groupName(group, language)
}
export const groupName = (group: string, language: Language): string => (group === SUPPLIES ? tablet[language].products.words.supplies : nameOf(group)[language])
