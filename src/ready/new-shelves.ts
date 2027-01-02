// Gli scaffali che arrivano con la fase 2, tutti insieme e pieni, alle 07:00 del primo giorno: quelli ad angolo, la gondola doppia con le sue
// testate, i ripiani che pendono, i ganci e i cestelli. Serve a guardarli, e a vedere come ci si prende la merce.
import { furnished, type Furnished } from './furnished'
import type { ReadyGame } from './replay'

const PLAN: readonly Furnished[] = [
  ['checkout-compact', 9, 10, 1, ['paper-bags', 500]],
  ['corner-shelf-inner', 2, 2, 2, ['cookies', 30]],
  ['slanted-shelf', 3, 2, 2, ['white-wine', 16], ['potato-chips', 12], ['apple-juice', 20]],
  ['pegboard-panel', 5, 2, 2, ['candy', 24], ['chewing-gum', 80], ['snack-bars', 24], ['peanuts', 17]],
  ['basket-shelf', 6, 2, 2, ['snack-bars', 40], ['ketchup', 22], ['canned-tuna', 50], ['peeled-tomatoes', 25]],
  ['split-shelf', 7, 2, 2, ['honey', 30], ['pesto', 30], ['sugar', 18], ['red-wine', 12], ['iced-tea', 9]],
  ['heavy-duty-shelf', 9, 2, 2, ['cola', 37], ['still-water', 37]],
  ['slanted-shelf', 2, 4, 1, ['spaghetti', 25], ['canned-tuna', 62], ['chocolate', 60]],
  ['pegboard-panel', 2, 6, 1, ['tea', 24], ['taralli', 8], ['candy', 10], ['potato-chips', 6]],
  ['end-cap', 4, 5, 3, ['cola', 20]],
  ['gondola-large', 5, 5, 2, ['red-wine', 20], ['apple-juice', 24], ['sugar', 30], ['peanuts', 42], ['cocoa', 40], ['white-wine', 20], ['iced-tea', 15], ['rusks', 20]],
  ['end-cap', 9, 5, 1, ['sparkling-wine', 26]],
  ['gondola-low', 4, 8, 2, ['cereal', 12], ['coffee', 40]],
  ['corner-shelf-outer', 6, 8, 2, ['crackers', 36]],
  ['display-shelf-low', 7, 8, 2, ['lemonade', 12], ['tomato-puree', 20]],
]

export const newShelves: ReadyGame = {
  name: 'new-shelves',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 2, game: 'ready-new-shelves' },
  moves: furnished(2_000_000, PLAN),
}
