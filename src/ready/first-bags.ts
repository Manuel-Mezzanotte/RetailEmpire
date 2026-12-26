// Le prime buste (SC-E15), alle 09:30: la cassa è montata ma non ne ha ancora, e allo scarico c'è il loro collo, insieme a uno di riso. Nel retro
// c'è uno scaffale vuoto, dove ci sta tutto: è la partita in cui lo scarico si svuota fino in fondo.
import { START_TIME, TRANSPORT, getGoods, minutes } from '../catalog'
import { lot } from '../shared/basics'
import type { OrderLine } from '../shared/commands'
import { furnished } from './furnished'
import type { Move, ReadyGame } from './replay'

const LINES: readonly OrderLine[] = [{ product: 'rice', crates: 1 }, { product: 'paper-bags', crates: 1 }]
const after = (time: number, command: Move['command']): Move => ({ at: START_TIME + minutes(time), command })

export const firstBags: ReadyGame = {
  name: 'first-bags',
  start: { shop: 'Bottega di prova', symbol: 0, main: 27, second: 24, avatar: 0, difficulty: 'normal', seed: 6, game: 'ready-first-bags' },
  moves: [
    ...furnished(250_000, [['checkout-compact', 9, 9, 1], ['wall-shelf-small', 2, 2, 2, ['rice', 0]]]),
    // il prezzo del catalogo, con il suo trasporto (ME-25)
    after(0, { do: 'goods.order', lines: LINES, cost: LINES.reduce((sum, { product, crates }) => sum + crates * (getGoods(product).crate * getGoods(product).cost + TRANSPORT.crate), TRANSPORT.order) }),
    // il proprietario aspetta lì accanto
    after(100, { do: 'owner.go', to: lot(16, 8) }),
    after(150, { do: 'dev.furniture', model: 'storage-rack-small', place: { ...lot(16, 2), facing: 2 } }),
  ],
}
