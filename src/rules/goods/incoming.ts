// La merce in viaggio, contata come già arrivata (ME-31, ME-33). Guarda e basta.
import type { CatalogId, Id, Time } from '../../shared/basics'
import type { State } from '../state'
import { inOrder, loadsOf } from './arrivals'
import type { Asking } from './reserved'
import { boardOf, relabelled, settling, type Board, type Load } from './stow'

type Coming = readonly { readonly arrives: Time; readonly loads: readonly Load[] }[]
const comingTo = (state: State): Coming => inOrder(state).map((delivery) => ({ arrives: delivery.arrives, loads: loadsOf(delivery) }))
/** Fa arrivare sul quadro una consegna dopo l'altra. Di ognuna, quanti pezzi non troverebbero posto. */
function land(coming: Coming, board: Board): readonly number[] {
  const settle = settling(board)
  return coming.map(({ loads }) => settle(loads).left)
}

/** Il posto per tutto il resto (ME-33): quello che resterebbe se la merce in viaggio fosse già arrivata. `asking`: chi sta decidendo dove va ciò che porta (reserved.ts). */
export function boardAfterArrivals(state: State, asking: Asking | null = null): Board {
  const board = boardOf(state, null, asking)
  land(comingTo(state), board)
  return board
}

/**
 * L'ora della prima consegna che con questo quadro resterebbe senza posto, mentre adesso ce l'ha; `null` se va bene (ME-33). Il quadro è
 * quello che ci sarebbe dopo il cambiamento: senza un arredo e con la sua merce già altrove, o con un altro cartellino.
 */
export const neededAt = (state: State, board: Board): Time | null => asking(state)(board)
/** Chi sa rispondere, com'è il negozio in questo istante: ciò che arriva, e quanto resterebbe fuori adesso, lo conta una volta sola. */
function asking(state: State): (board: Board) => Time | null {
  const coming = comingTo(state), now = land(coming, boardOf(state))
  return (board) => {
    const then = land(coming, board)
    return coming.find((_, index) => then[index] > now[index])?.arrives ?? null
  }
}

/** La stessa domanda, per dei moduli che cambiano cartellino. */
export type IfLabelled = (furniture: Id, shelves: readonly number[], label: CatalogId | null) => Time | null
/** Per chi lo chiede più volte di fila, come una pagina per ogni suo modulo. Non conta niente finché nessuno glielo chiede. */
export function ifLabelled(state: State): IfLabelled {
  let known: { readonly board: Board; readonly ask: (board: Board) => Time | null } | null = null
  return (furniture, shelves, label) => {
    known ??= { board: boardOf(state), ask: asking(state) }
    return known.ask(relabelled(known.board, furniture, shelves, label))
  }
}
