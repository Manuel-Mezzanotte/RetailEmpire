// Il quartiere (CL-04…09), il giorno 10 alle 10:00: un negozietto che ha aperto tutti i giorni, con i cestini e una fila di carrelli, e in sala un
// gruppo di ogni profilo. Mancano i tecnologici, che qui non trovano niente (CL-21), e gli abituali, che non ci sono ancora (CL-10). Stamattina alla
// cassa non c'è nessuno, e così chi è entrato è ancora dentro. Chi c'è lo decidono il seme e l'ora: se cambiano le regole dei clienti, si cambiano qui.
import { START_TIME, minutes } from '../catalog'
import { furnished } from './furnished'
import type { Move, ReadyGame } from './replay'

/** Un'ora di un giorno, contando i giorni da 1. */
const on = (day: number, hour: number, minute: number, command: Move['command']): Move => ({ at: START_TIME + minutes(((day - 1) * 24 + hour - 7) * 60 + minute), command })
/** Il numero della cassa: lo danno le regole. */
const CHECKOUT = 54

export const neighbourhood: ReadyGame = {
  name: 'neighbourhood',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 43, game: 'ready-neighbourhood' },
  moves: [
    ...furnished(2_000_000, [
      ['checkout-compact', 9, 9, 1, ['paper-bags', 500]],
      ['cart-row', 5, 12, 2],
      ['basket-stand-small', 7, 11, 0],
      ['wall-shelf-large', 4, 9, 0, ['rice', 70]],
      ['wall-shelf-large', 4, 6, 0, ['olive-oil', 48]],
      ['wall-shelf-small', 2, 2, 2, ['spaghetti', 30]],
      ['wall-shelf-small', 3, 2, 2, ['penne', 28]],
      ['wall-shelf-small', 4, 2, 2, ['flour', 26]],
      ['fridge-double-door', 6, 2, 2,
        ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['yogurt', 20], ['yogurt', 20], ['butter', 12], ['cream', 20], ['mozzarella', 6]],
      ['fridge-double-door', 8, 2, 2, ['eggs', 8], ['eggs', 8], ['eggs', 8], ['ricotta', 16], ['fresh-pasta', 12], ['lactose-free-milk', 8]],
    ]),
    on(1, 7, 0, { do: 'shop.open' }),
    // «Servi» finisce quando il negozio chiude (PA-34): ogni mattina va premuto di nuovo. E ogni mattina i ripiani sono pieni
    ...Array.from({ length: 9 }, (_, day) => [
      on(day + 1, 7, 0, { do: 'owner.work', work: { kind: 'serve', station: CHECKOUT } }),
      on(day + 2, 6, 0, { do: 'dev.refill' }),
    ]).flat(),
    // non fa niente: è solo l'ora in cui la partita comincia
    on(10, 10, 0, { do: 'notice.read', notices: [] }),
  ],
}
