// Rifare una partita: un inizio e le sue mosse (docs/TECNICA.md, 12). Così sono fatte le partite pronte, e il caso da rifare quando le
// regole si fermano (docs/TECNICA.md, 8).
import { advance, applyDev, createGame, type DevCommand, type State } from '../rules'
import type { Time } from '../shared/basics'
import type { Command } from '../shared/commands'
import type { NewGame } from '../shared/envelopes'

/** Una mossa del giocatore o, solo qui, una di sviluppo. */
export interface Move { readonly at: Time; readonly command: Command | DevCommand }
export interface ReadyGame { readonly name: string; readonly start: NewGame; readonly moves: readonly Move[] }

/** Rifà le mosse, ognuna al suo istante. Se una non si può più fare si ferma e dice quale. */
export function replay(state: State, moves: readonly Move[]): State {
  for (const [index, { at, command }] of moves.entries()) {
    advance(state, at)
    const reply = applyDev(state, command)
    if (!reply.ok) throw new Error(`la mossa ${index + 1}, «${command.do}» a ${at}, non si può più fare: ${JSON.stringify(reply.why)}`)
  }
  return state
}
export const play = ({ start, moves }: ReadyGame): State => replay(createGame(start), moves)
