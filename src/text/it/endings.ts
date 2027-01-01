// Come finisce una parola che parla di un prodotto: «finito», «finita», «finiti», «finite» (SC-182). In inglese non cambia mai.
import type { CatalogId } from '../../shared/basics'

export type Ending = 'o' | 'a' | 'i' | 'e'

/** Un prodotto di una fase nuova si aggiunge qui: tests/text/names.test.ts si ferma se ne manca uno. */
const ENDINGS: Readonly<Record<CatalogId, Ending>> = {
  'butter': 'o', 'couscous': 'o', 'cream': 'a', 'eggs': 'e', 'flour': 'a', 'fresh-milk': 'o', 'fresh-pasta': 'a', 'lactose-free-milk': 'o', 'mozzarella': 'a',
  'olive-oil': 'o', 'penne': 'e', 'polenta': 'a', 'pudding': 'o', 'rice': 'o', 'ricotta': 'a', 'salt': 'o', 'spaghetti': 'i', 'sugar': 'o', 'vinegar': 'o', 'yogurt': 'o',
}
export const endingOf = (product: CatalogId): Ending => ENDINGS[product] ?? 'o'
