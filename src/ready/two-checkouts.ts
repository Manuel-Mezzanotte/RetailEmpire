// Due casse servite insieme (CL-84, CL-88), lunedì alle 10:32: le file si sono riempite finché non serviva nessuno, e alle 10:30 sono arrivati
// due cassieri. Nel gioco i dipendenti ci sono dalla fase 3: fin lì due file così si vedono solo qui. Una cassa è a destra e l'altra a sinistra,
// e la merce è da tutte e due le parti: chi ha finito va alla più vicina (CL-90). Quanti sono in fila lo decide il seme.
import { START_TIME, minutes } from '../catalog'
import { lot } from '../shared/basics'
import { furnished } from './furnished'
import type { Move, ReadyGame } from './replay'

const after = (time: number, command: Move['command']): Move => ({ at: START_TIME + minutes(time), command })
/** I numeri delle due casse: li danno le regole, uno dopo l'altro. */
const RIGHT = 54, LEFT = 56

export const twoCheckouts: ReadyGame = {
  name: 'two-checkouts',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 8, game: 'ready-two-checkouts' },
  moves: [
    ...furnished(2_000_000, [
      ['checkout-compact', 10, 9, 1, ['paper-bags', 500]],
      ['checkout-compact', 5, 9, 3, ['paper-bags', 500]],
      ['cart-row', 5, 12, 2],
      ['basket-stand-small', 7, 11, 0],
      ['fridge-double-door', 2, 2, 2,
        ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['yogurt', 20], ['yogurt', 20], ['butter', 12], ['cream', 20], ['mozzarella', 6]],
      ['wall-shelf-small', 4, 2, 2, ['spaghetti', 30]],
      ['wall-shelf-small', 5, 2, 2, ['rice', 25]],
      ['wall-shelf-small', 6, 2, 2, ['penne', 28]],
      ['wall-shelf-small', 2, 4, 1, ['salt', 30]],
      ['wall-shelf-small', 2, 5, 1, ['flour', 26]],
      ['wall-shelf-small', 2, 6, 1, ['sugar', 24]],
      ['fridge-double-door', 11, 2, 2,
        ['eggs', 8], ['eggs', 8], ['eggs', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['ricotta', 16], ['fresh-pasta', 12], ['lactose-free-milk', 8]],
      ['wall-shelf-small', 8, 2, 2, ['couscous', 24]],
      ['wall-shelf-small', 9, 2, 2, ['polenta', 20]],
      ['wall-shelf-small', 10, 2, 2, ['vinegar', 18]],
      ['gondola-small', 9, 5, 0, ['spaghetti', 35], ['rice', 30]],
      ['gondola-small', 11, 5, 0, ['penne', 30], ['flour', 33]],
      ['gondola-small', 5, 5, 0, ['sugar', 28], ['penne', 30]],
    ]),
    after(0, { do: 'shop.open' }),
    after(0, { do: 'owner.go', to: lot(18, 8) }),
    after(210, { do: 'dev.cashier', checkout: RIGHT }),
    after(210, { do: 'dev.cashier', checkout: LEFT }),
    // è già lì: è solo l'ora in cui la partita comincia
    after(212, { do: 'owner.go', to: lot(18, 8) }),
  ],
}
