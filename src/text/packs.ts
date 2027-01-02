// Come si conta un prodotto (SC-209): la frutta e la verdura sfuse a sacchetti, le banane a caschi, le fragole a vaschette, tutto il resto a pezzi.
import { getGoods } from '../catalog'
import type { CatalogId } from '../shared/basics'

export type Pack = 'item' | 'bag' | 'bunch' | 'punnet'
const LOOSE: readonly (CatalogId | null)[] = ['dept-fruit', 'dept-vegetables']
/** Quelle che si prendono a una a una, e quelle che hanno già la loro confezione. */
const ON_THEIR_OWN: Readonly<Record<CatalogId, Pack>> = { bananas: 'bunch', strawberries: 'punnet', watermelons: 'item', melons: 'item', lettuce: 'item' }
/** Senza un prodotto si parla di merce in generale: a pezzi. */
export const packOf = (product?: CatalogId): Pack => (product === undefined ? 'item' : ON_THEIR_OWN[product] ?? (LOOSE.includes(getGoods(product).department) ? 'bag' : 'item'))
