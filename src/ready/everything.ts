// Il negozio che ha di tutto, il giorno 9 alle 12:45: i sessantaquattro prodotti che oggi si vendono, ognuno su un suo ripiano, con i cestini
// dentro e una fila di carrelli fuori. È passata la prima settimana, quindi le liste sono quelle di sempre (CL-40): qui si vede chi fa la spesa
// grande e prende un carrello (CL-64…66): a mezzogiorno in sala ce n'è più d'uno. Quando arriva un reparto nuovo si aggiungono qui i suoi ripiani.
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
  // la parete in fondo
  ['fridge-double-door', 2, 2, 2,
    ['fresh-milk', 8], ['fresh-milk', 8], ['lactose-free-milk', 8], ['yogurt', 20], ['yogurt', 20], ['butter', 25], ['cream', 20], ['mozzarella', 20], ['ricotta', 16], ['pudding', 20]],
  ['fridge-double-door', 4, 2, 2, ['eggs', 8], ['eggs', 8], ['fresh-pasta', 12], ['fresh-milk', 8], ['fresh-milk', 8]],
  ['wall-shelf-tall', 6, 2, 2, ['still-water', 30], ['sparkling-water', 30]],
  ['wall-shelf-tall', 8, 2, 2, ['cola', 30], ['orange-soda', 30]],
  ['wall-shelf-tall', 10, 2, 2, ['beer', 120], ['energy-drink', 120]],
  ['split-shelf', 12, 2, 2, ['lemonade', 9], ['iced-tea', 9], ['lemon-lime-soda', 9], ['apple-juice', 14], ['pear-juice', 14]],
  // la parete a sinistra
  ['split-shelf', 2, 4, 1, ['honey', 30], ['jam', 30], ['hazelnut-spread', 30], ['pesto', 30], ['cocoa', 30]],
  ['wall-shelf-tall', 2, 6, 1, ['tomato-puree', 48], ['olive-oil', 40]],
  ['pegboard-panel', 2, 8, 1, ['candy', 24], ['chewing-gum', 80], ['snack-bars', 24], ['tea', 24]],
  ['pegboard-panel', 2, 9, 1, ['peanuts', 17], ['potato-chips', 6], ['popcorn', 6], ['taralli', 8]],
  // le tre gondole in mezzo: dispensa e conserve, colazione e vini, scatolame e snack
  ['gondola-large', 4, 5, 2, ['spaghetti', 30], ['penne', 30], ['rice', 30], ['flour', 30], ['sugar', 30], ['salt', 37], ['vinegar', 24], ['polenta', 30]],
  ['gondola-large', 4, 8, 2, ['cereal', 15], ['muesli', 25], ['cookies', 20], ['rusks', 21], ['red-wine', 20], ['white-wine', 20], ['sparkling-wine', 20], ['couscous', 30]],
  ['gondola-large', 10, 5, 2, ['peeled-tomatoes', 37], ['canned-tuna', 75], ['chickpeas', 37], ['beans', 37], ['peas', 37], ['sweetcorn', 37], ['ketchup', 33], ['mayonnaise', 33]],
  // accanto all'ingresso
  ['wall-shelf-tall', 3, 11, 0, ['coffee', 100], ['crackers', 50]],
  ['wall-shelf-tall', 5, 11, 0, ['breadsticks', 60], ['chocolate', 240]],
]

export const everything: ReadyGame = {
  name: 'everything',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 7, game: 'ready-everything' },
  moves: [
    ...furnished(4_000_000, PLAN),
    on(1, 7, 0, { do: 'shop.open' }),
    // «Servi» finisce quando il negozio chiude (PA-34): ogni mattina va premuto di nuovo. E ogni mattina i ripiani sono pieni
    ...Array.from({ length: 9 }, (_, day) => [on(day + 1, 6, 0, { do: 'dev.refill' }), on(day + 1, 7, 0, { do: 'owner.work', work: { kind: 'serve', station: CHECKOUT } })]).flat().slice(1),
    // non fa niente: è solo l'ora in cui la partita comincia
    on(9, 12, 45, { do: 'notice.read', notices: [] }),
  ],
}
