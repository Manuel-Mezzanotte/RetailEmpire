// La merce del negozio finto, le spese dei suoi clienti e chi sono.
import type { CatalogId, Cents, Slot } from '../../shared/basics'
import type { Profile, Travel } from '../../shared/visitors'

type Goods = readonly [product: CatalogId, units: number]
const shelves = (...all: Goods[]): { product: CatalogId; units: number }[] => all.map(([product, units]) => ({ product, units }))

/** Che cosa c'è sui ripiani all'inizio, per il posto che un arredo ha in `FULL_PLAN`. Il frigo 8 è quello disegnato in SC-60. */
export const SHELVES: Readonly<Record<Slot, readonly { readonly product: CatalogId; readonly units: number }[]>> = {
  0: shelves(['paper-bags', 340]), 1: shelves(['paper-bags', 500]),
  2: shelves(['couscous', 24]), 3: shelves(['flour', 26]), 4: shelves(['olive-oil', 14]), 5: shelves(['penne', 28]), 6: shelves(['polenta', 20]), 7: shelves(['rice', 22]),
  8: shelves(
    ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 3], ['fresh-milk', 0],
    ['yogurt', 14], ['yogurt', 20], ['butter', 0], ['mozzarella', 6], ['cream', 20],
  ),
  9: shelves(
    ['eggs', 8], ['eggs', 6], ['lactose-free-milk', 8], ['lactose-free-milk', 7], ['fresh-pasta', 12],
    ['fresh-pasta', 9], ['ricotta', 16], ['ricotta', 11], ['pudding', 20], ['pudding', 13],
  ),
  10: shelves(['salt', 30]), 11: shelves(['spaghetti', 27]), 12: shelves(['sugar', 24]), 13: shelves(['vinegar', 18]),
  14: shelves(['spaghetti', 30]), 15: shelves(['rice', 25]), 16: shelves(['penne', 21]),
  17: shelves(['spaghetti', 35], ['penne', 30]), 18: shelves(['sugar', 28], ['flour', 33]), 19: shelves(['olive-oil', 48]), 20: shelves(['rice', 70]),
  21: shelves(['spaghetti', 60], ['penne', 72]), 22: shelves(['rice', 40], ['flour', 36]), 23: shelves(['olive-oil', 24], ['sugar', 18]), 24: shelves(['salt', 60]),
}

/** Le spese, una dopo l'altra: chi entra prende la prossima. Quasi tutte passano dal frigo 8, che così si svuota. */
export const LISTS: readonly (readonly Goods[])[] = [
  [['fresh-milk', 6], ['spaghetti', 1]], [['yogurt', 6], ['rice', 1]], [['butter', 3], ['flour', 2], ['sugar', 1]], [['mozzarella', 3], ['olive-oil', 1]],
  [['cream', 4], ['penne', 2]], [['fresh-milk', 4], ['eggs', 1], ['salt', 1]], [['fresh-pasta', 2], ['ricotta', 1]], [['yogurt', 5], ['fresh-milk', 3], ['couscous', 1]],
  [['pudding', 3], ['polenta', 1]], [['mozzarella', 2], ['cream', 3], ['vinegar', 1]], [['butter', 4]],
]

/** Chi entra: il suo passo rispetto a quello del proprietario, su cento (CL-05), chi è con lui e quanto ha con sé. Qui vengono tutti a piedi. */
export const PROFILES: readonly { readonly profile: Profile; readonly pace: number; readonly companions: number; readonly travel: Travel; readonly budget: Cents }[] = [
  { profile: 'student', pace: 110, companions: 0, travel: 'foot', budget: 2_400 }, { profile: 'worker', pace: 120, companions: 0, travel: 'foot', budget: 3_800 },
  { profile: 'family', pace: 90, companions: 2, travel: 'foot', budget: 8_500 }, { profile: 'senior', pace: 70, companions: 0, travel: 'foot', budget: 3_000 },
  { profile: 'wealthy', pace: 100, companions: 0, travel: 'foot', budget: 12_000 },
]
