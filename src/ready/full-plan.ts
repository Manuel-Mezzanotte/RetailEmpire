// La pianta piena di CO-E7: i 26 arredi nell'ordine in cui si comprano, riforniti, alle 07:00 del primo giorno. Al posto dei due 037, che
// arrivano nella fase 2, ci sono due scaffali 002, rivolti anche loro a nord. Il frigo in (8, 2) è quello disegnato in SC-60.
import { furnished, type Furnished } from './furnished'
import type { ReadyGame } from './replay'

const PLAN: readonly Furnished[] = [
  ['checkout-compact', 9, 9, 1, ['paper-bags', 500]],
  ['checkout-compact', 9, 7, 1, ['paper-bags', 500]],
  ['wall-shelf-small', 2, 2, 2, ['couscous', 24]],
  ['wall-shelf-small', 3, 2, 2, ['flour', 26]],
  ['wall-shelf-small', 4, 2, 2, ['olive-oil', 14]],
  ['wall-shelf-small', 5, 2, 2, ['penne', 28]],
  ['wall-shelf-small', 6, 2, 2, ['polenta', 20]],
  ['wall-shelf-small', 7, 2, 2, ['rice', 22]],
  ['fridge-double-door', 8, 2, 2,
    ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 3], ['fresh-milk', 0], ['yogurt', 14], ['yogurt', 20], ['butter', 0], ['mozzarella', 6], ['cream', 20]],
  ['fridge-double-door', 10, 2, 2,
    ['eggs', 8], ['eggs', 6], ['lactose-free-milk', 8], ['lactose-free-milk', 7], ['fresh-pasta', 12], ['fresh-pasta', 9], ['ricotta', 16], ['ricotta', 11], ['pudding', 20], ['pudding', 13]],
  ['wall-shelf-small', 2, 4, 1, ['salt', 30]],
  ['wall-shelf-small', 2, 5, 1, ['spaghetti', 27]],
  ['wall-shelf-small', 2, 6, 1, ['sugar', 24]],
  ['wall-shelf-small', 2, 7, 1, ['vinegar', 18]],
  ['wall-shelf-small', 2, 8, 1, ['spaghetti', 30]],
  ['wall-shelf-small', 2, 9, 1, ['rice', 25]],
  ['wall-shelf-small', 2, 10, 1, ['penne', 21]],
  ['gondola-small', 4, 5, 0, ['spaghetti', 35], ['penne', 30]],
  ['gondola-small', 6, 5, 0, ['sugar', 28], ['flour', 33]],
  ['wall-shelf-large', 4, 8, 0, ['olive-oil', 48]],
  ['wall-shelf-large', 4, 10, 0, ['rice', 70]],
  ['storage-rack-small', 16, 2, 2, ['spaghetti', 60], ['penne', 72]],
  ['storage-rack-small', 17, 2, 2, ['rice', 40], ['flour', 36]],
  ['storage-rack-small', 18, 2, 2, ['olive-oil', 24], ['sugar', 48]],
  ['storage-rack-small', 19, 2, 2, ['salt', 60]],
  ['storage-rack-small', 20, 2, 2],
]

export const fullPlan: ReadyGame = {
  name: 'full-plan',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 2, game: 'ready-full-plan' },
  moves: furnished(2_000_000, PLAN),
}
