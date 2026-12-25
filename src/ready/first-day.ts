// Lunedì, ore 07:00: il negozio è vuoto. È una partita nuova, senza nessuna mossa.
import type { ReadyGame } from './replay'

export const firstDay: ReadyGame = {
  name: 'first-day',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 1, game: 'ready-first-day' },
  moves: [],
}
