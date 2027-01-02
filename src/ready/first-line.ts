// La prima fila (CL-90), alle 08:34: il negozio è aperto da un'ora e mezza, tre clienti hanno fatto la spesa e aspettano, e il proprietario è nel
// retro. È la partita del primo scontrino. Quanti sono lo decidono i dadi dei clienti: se le loro regole cambiano, qui si cambiano il seme e l'ora.
import { START_TIME, minutes } from '../catalog'
import { lot } from '../shared/basics'
import { furnished } from './furnished'
import type { Move, ReadyGame } from './replay'

const after = (time: number, command: Move['command']): Move => ({ at: START_TIME + minutes(time), command })

export const firstLine: ReadyGame = {
  name: 'first-line',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 1459, game: 'ready-first-line' },
  moves: [
    ...furnished(250_000, [
      ['checkout-compact', 9, 9, 1, ['paper-bags', 100]],
      ['wall-shelf-small', 2, 2, 2, ['spaghetti', 30]],
      ['wall-shelf-small', 3, 2, 2, ['rice', 25]],
      ['wall-shelf-small', 4, 2, 2, ['penne', 28]],
      ['wall-shelf-small', 5, 2, 2, ['flour', 26]],
      ['fridge-double-door', 8, 2, 2, ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8]],
      ['storage-rack-small', 16, 2, 2, ['paper-bags', 100]],
    ]),
    after(0, { do: 'shop.open' }),
    after(0, { do: 'owner.go', to: lot(18, 8) }),
    // è già lì: è solo l'ora in cui la partita comincia
    after(94, { do: 'owner.go', to: lot(18, 8) }),
  ],
}
