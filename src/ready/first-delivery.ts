// La merce che aspetta allo scarico, alle 11:00. Quattro colli sono arrivati alle 09:00, quando nel retro non c'era ancora uno scaffale;
// adesso ce ne sono tre, vuoti, e il camion di un secondo ordine sta entrando. Il latte resta fuori comunque: vuole un arredo freddo.
import { START_TIME, TRANSPORT, getGoods, minutes } from '../catalog'
import { lot } from '../shared/basics'
import type { OrderLine } from '../shared/commands'
import { furnished } from './furnished'
import type { Move, ReadyGame } from './replay'

/** Tanti minuti dopo le 07:00. */
const after = (time: number, command: Move['command']): Move => ({ at: START_TIME + minutes(time), command })
/** Un ordine al prezzo del catalogo, con il suo trasporto (ME-25). */
const order = (...lines: readonly OrderLine[]): Move['command'] =>
  ({ do: 'goods.order', lines, cost: lines.reduce((sum, { product, crates }) => sum + crates * (getGoods(product).crate * getGoods(product).cost + TRANSPORT.crate), TRANSPORT.order) })

export const firstDelivery: ReadyGame = {
  name: 'first-delivery',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 5, game: 'ready-first-delivery' },
  moves: [
    ...furnished(250_000, [
      ['checkout-compact', 9, 9, 1, ['paper-bags', 100]],
      ['wall-shelf-small', 2, 2, 2, ['spaghetti', 4]],
      ['wall-shelf-small', 3, 2, 2, ['rice', 0]],
    ]),
    after(0, order({ product: 'spaghetti', crates: 2 }, { product: 'rice', crates: 1 }, { product: 'fresh-milk', crates: 1 })),
    after(121, order({ product: 'penne', crates: 1 }, { product: 'flour', crates: 1 })),
    // il proprietario aspetta lì accanto
    after(180, { do: 'owner.go', to: lot(16, 8) }),
    ...[16, 17, 18].map((col) => after(240, { do: 'dev.furniture', model: 'storage-rack-small', place: { ...lot(col, 2), facing: 2 } })),
  ],
}
