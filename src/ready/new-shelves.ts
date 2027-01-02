// Gli scaffali che arrivano con la fase 2, tutti insieme: quelli ad angolo, la gondola doppia con le sue testate, i ripiani che pendono, i ganci
// e i cestelli, con i prodotti nuovi. È giovedì, il giorno 4, alle 08:05: il negozio è aperto, e fra poco chi ha una lista lunga prende un carrello,
// fa la spesa, paga e lo riporta. Chi viene lo decidono il seme e l'ora: se cambiano le regole dei clienti, si cambiano qui.
import { START_TIME, minutes } from '../catalog'
import { furnished, type Furnished } from './furnished'
import type { Move, ReadyGame } from './replay'

/** Un'ora di un giorno, contando i giorni da 1. */
const on = (day: number, hour: number, minute: number, command: Move['command']): Move => ({ at: START_TIME + minutes(((day - 1) * 24 + hour - 7) * 60 + minute), command })
/** Il numero della cassa: lo danno le regole. */
const CHECKOUT = 54

const PLAN: readonly Furnished[] = [
  ['checkout-compact', 9, 9, 1, ['paper-bags', 500]],
  ['cart-row', 5, 12, 2],
  ['basket-stand-small', 7, 11, 0],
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
  ['meat-display-case', 11, 2, 2, ['steak', 15], ['ground-beef', 14], ['chicken', 9], ['sausages', 15], ['burger-patties', 12]],
  ['fish-display-case', 11, 6, 2, ['salmon', 8], ['sea-bream', 8], ['sea-bass', 8], ['mussels', 8], ['squid', 8]],
  ['produce-stand-4', 12, 9, 2, ['apples', 33], ['lettuce', 16], ['carrots', 24], ['bananas', 20]],
  ['produce-stand-2', 11, 9, 2, ['oranges', 20], ['tomatoes', 33]],
]

export const newShelves: ReadyGame = {
  name: 'new-shelves',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 2, game: 'ready-new-shelves' },
  moves: [
    ...furnished(2_000_000, PLAN),
    on(1, 7, 0, { do: 'shop.open' }),
    on(1, 7, 0, { do: 'owner.work', work: { kind: 'serve', station: CHECKOUT } }),
    // «Servi» finisce quando il negozio chiude (PA-34): ogni mattina va premuto di nuovo. E ogni mattina i ripiani sono pieni
    ...[2, 3, 4].flatMap((day) => [on(day, 6, 0, { do: 'dev.refill' }), on(day, 7, 0, { do: 'owner.work', work: { kind: 'serve', station: CHECKOUT } })]),
    // non fa niente: è solo l'ora in cui la partita comincia
    on(4, 8, 5, { do: 'notice.read', notices: [] }),
  ],
}
