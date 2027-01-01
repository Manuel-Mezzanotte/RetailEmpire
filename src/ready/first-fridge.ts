// Il negozio di prova della guida (CA-E9): una cassa con cento buste, due scaffali vuoti, e il primo frigorifero con 24 bottiglie di latte.
import { furnished } from './furnished'
import type { ReadyGame } from './replay'

export const firstFridge: ReadyGame = {
  name: 'first-fridge',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 3, game: 'ready-first-fridge' },
  moves: furnished(250_000, [
    ['checkout-compact', 9, 9, 1, ['paper-bags', 100]],
    ['wall-shelf-small', 2, 2, 2],
    ['wall-shelf-small', 3, 2, 2],
    ['fridge-double-door', 8, 2, 2, ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8]],
  ]),
}
