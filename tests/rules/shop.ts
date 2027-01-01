// Una partita per le prove, e come la si porta avanti: dopo ogni comando e a ogni minuto di gioco girano tutti i controlli.
import assert from 'node:assert/strict'
import { advance, apply, check, createGame, takeFrame, type State } from '../../src/rules'
import { cellFrom, cellNumber, lot, type Cell, type Time } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { NewGame } from '../../src/shared/envelopes'
import type { Reply } from '../../src/shared/reasons'

export const MARTA: NewGame = { shop: 'Da Marta', symbol: 3, main: 24, second: 9, avatar: 1, difficulty: 'normal', seed: 20261225, game: 'prova-1' }
/** Una partita appena cominciata, ma con il proprietario in (11, 11), accanto all'ingresso: da lì partono le strade contate a mano, come quella di PA-E9. */
export function newShop(choices: Partial<NewGame> = {}): State {
  const state = createGame({ ...MARTA, ...choices })
  state.people[0].cell = cellNumber(lot(11, 11))
  takeFrame(state)                                    // la novità di quando è nato dice ancora dove comincia davvero: la vista lo rimetterebbe lì
  return state
}

export const sound = (state: State): void => assert.deepEqual(check(state), [], `alle ${clock(state.now)}`)
export const clock = (at: Time): string => `giorno ${Math.floor(at / 1_440_000) + 1}, minuto ${(at % 1_440_000) / 1_000}`

/** Un comando, e subito tutti i controlli. */
export function order(state: State, command: Command): Reply {
  const reply = apply(state, command)
  sound(state)
  return reply
}
/** Un comando che deve riuscire; dà il codice di ciò che è nato, se è nato qualcosa. */
export function must(state: State, command: Command): number {
  const reply = order(state, command)
  assert.ok(reply.ok, `${command.do}: ${JSON.stringify(reply)}`)
  return reply.made ?? 0
}
/** Porta avanti il negozio di tanti minuti, controllando ogni minuto. */
export function pass(state: State, minutes: number): void {
  const end = state.now + Math.round(minutes * 1_000)
  while (state.now < end) { advance(state, Math.min(end, state.now + 1_000)); sound(state) }
}

/** Le caselle si contano dal lotto, come nei capitoli: (11, 11) è quella accanto all'ingresso, dove `newShop` mette il proprietario. */
export const inLot = (cell: number): [number, number] => { const { col, row } = cellFrom(cell); return [col - 48, row - 66] }
export const go = (col: number, row: number): Command => ({ do: 'owner.go', to: lot(col, row) })
export const at = (col: number, row: number): Cell => lot(col, row)
