// La prima mattina, con i comandi del giocatore e basta: i 1.500 € dell'inizio, meno 100. Alle 08:58 tre pacchi aspettano di essere
// montati. La cassa arriva due minuti dopo, l'ultimo scaffale fra un'ora.
import { START_TIME, getFurniture, minutes } from '../catalog'
import { lot, type CatalogId, type Facing } from '../shared/basics'
import type { Move, ReadyGame } from './replay'

/** Comprato a prezzo pieno, tanti minuti dopo le 07:00. */
const buy = (after: number, model: CatalogId, col: number, row: number, facing: Facing): Move =>
  ({ at: START_TIME + minutes(after), command: { do: 'furniture.buy', model, place: { ...lot(col, row), facing }, cost: getFurniture(model).price } })

export const firstFurniture: ReadyGame = {
  name: 'first-furniture',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 4, game: 'ready-first-furniture' },
  moves: [
    buy(0, 'checkout-compact', 9, 9, 1),
    buy(0, 'wall-shelf-small', 2, 2, 2),
    buy(0, 'wall-shelf-small', 3, 2, 2),
    buy(0, 'gondola-small', 4, 5, 0),
    { at: START_TIME + minutes(60), command: { do: 'owner.go', to: lot(3, 4) } },
    buy(118, 'wall-shelf-small', 4, 2, 2),
  ],
}
