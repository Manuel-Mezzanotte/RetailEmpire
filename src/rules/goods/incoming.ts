// La merce in viaggio, contata come già arrivata (ME-31, ME-33). Guarda e basta.
import type { Id, Time } from '../../shared/basics'
import type { State } from '../state'
import { inOrder, loadsOf } from './arrivals'
import { boardOf, settle, type Board } from './stow'

/** Fa arrivare sul quadro una consegna dopo l'altra. Di ognuna, quanti pezzi non troverebbero posto. */
const land = (state: State, board: Board): readonly number[] => inOrder(state).map((delivery) => settle(board, loadsOf(delivery)).left)

/** Il posto per tutto il resto (ME-33): quello che resterebbe se la merce in viaggio fosse già arrivata. `apart`: chi sta decidendo un viaggio nuovo (reserved.ts). */
export function boardAfterArrivals(state: State, apart: Id | null = null): Board {
  const board = boardOf(state, null, apart)
  land(state, board)
  return board
}

/**
 * L'ora della prima consegna che con questo quadro resterebbe senza posto, mentre adesso ce l'ha; `null` se va bene (ME-33). Il quadro è
 * quello che ci sarebbe dopo il cambiamento: senza un arredo e con la sua merce già altrove, o con un altro cartellino.
 */
export function neededAt(state: State, board: Board): Time | null {
  const now = land(state, boardOf(state)), then = land(state, board)
  return inOrder(state).find((_, index) => then[index] > now[index])?.arrives ?? null
}
