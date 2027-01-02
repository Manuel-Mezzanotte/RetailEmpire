// Il decimo giorno, alle 10:30: il negozio ha venduto tutti i giorni in cui era aperto, e il proprietario è sempre rimasto alla cassa. È la partita
// dei soldi (SO-29, SO-34): giorni da girare, i primi due con i soli totali, due senza un movimento, ogni reparto, e ciò che piano piano è finito.
import { START_TIME, TRANSPORT, getFurniture, getGoods, minutes } from '../catalog'
import { lot } from '../shared/basics'
import { furnished } from './furnished'
import type { Move, ReadyGame } from './replay'

/** Un'ora di un giorno, contando i giorni da 1. */
const on = (day: number, hour: number, command: Move['command']): Move => ({ at: START_TIME + minutes(((day - 1) * 24 + hour - 7) * 60), command })

const MILK = getGoods('fresh-milk'), EGGS = getGoods('eggs')
/** Quanto costa un collo, con il suo trasporto. */
const priceOf = ({ crate, cost }: typeof MILK): number => crate * cost + TRANSPORT.crate
/** Il numero della cassa e dello scaffale delle penne: li danno le regole, uno dopo l'altro. */
const CHECKOUT = 54, PENNE = 62
/** La domenica e il lunedì, dopo il primo, resta chiuso: nel Conto sono due colonne a zero, e nel registro non ci sono. */
const HOURS: Move['command'] = { do: 'shop.hours', week: Array.from({ length: 7 }, (_, day) => (day === 0 || day === 6 ? [] : [{ from: 480, to: 1_200 }])) }

export const tenthDay: ReadyGame = {
  name: 'tenth-day',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 50, game: 'ready-tenth-day' },
  moves: [
    ...furnished(1_500_000, [
      ['checkout-compact', 9, 9, 1, ['paper-bags', 500]],
      ['checkout-compact', 9, 7, 1, ['paper-bags', 500]],
      ['wall-shelf-small', 2, 2, 2, ['spaghetti', 30]],
      ['wall-shelf-small', 3, 2, 2, ['rice', 25]],
      ['wall-shelf-small', 4, 2, 2, ['penne', 28]],
      ['wall-shelf-small', 5, 2, 2, ['flour', 26]],
      ['fridge-double-door', 8, 2, 2, ['fresh-milk', 8], ['fresh-milk', 8], ['fresh-milk', 8], ['yogurt', 20], ['yogurt', 20], ['butter', 12], ['cream', 20]],
      ['fridge-double-door', 10, 2, 2, ['eggs', 8], ['eggs', 8], ['mozzarella', 6]],
      ['wall-shelf-large', 4, 8, 0, ['olive-oil', 48]],
      ['wall-shelf-large', 4, 10, 0, ['rice', 70]],
      ['storage-rack-small', 16, 2, 2],
    ]),
    on(1, 7, { do: 'shop.open' }),
    on(1, 7, { do: 'owner.work', work: { kind: 'serve', station: CHECKOUT } }),
    on(2, 7, HOURS),
    // «Servi» finisce quando il negozio chiude (PA-34): ogni mattina va premuto di nuovo
    ...[2, 3, 4, 5, 6, 9].map((day) => on(day, 7, { do: 'owner.work', work: { kind: 'serve', station: CHECKOUT } })),
    // il giorno prima si ordinano latte e uova: il latte resta allo scarico, le uova stamattina vanno nel frigo e si vendono. Poi si vende lo
    // scaffale delle penne, vuoto, e se ne compra uno
    on(9, 10, { do: 'goods.order', lines: [{ product: MILK.id, crates: 2 }, { product: EGGS.id, crates: 2 }], cost: 2 * (priceOf(MILK) + priceOf(EGGS)) + TRANSPORT.order }),
    on(10, 6, { do: 'owner.work', work: { kind: 'restockProduct', product: EGGS.id } }),
    on(10, 6, { do: 'owner.work', work: { kind: 'serve', station: CHECKOUT } }),
    on(10, 9, { do: 'furniture.sell', furniture: PENNE, value: 4_500 }),
    on(10, 10, { do: 'furniture.buy', model: 'gondola-small', place: { ...lot(6, 5), facing: 0 }, cost: getFurniture('gondola-small').price }),
    // non fa niente, perché sta già servendo: è solo l'ora in cui la partita comincia
    on(10, 10.5, { do: 'notice.read', notices: [] }),
  ],
}
