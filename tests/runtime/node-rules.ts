// Il processo delle regole in Node: le stesse buste, copiate e passate di mano come fra due processi veri. Il tempo lo fa passare la
// prova, un passo alla volta.
import assert from 'node:assert/strict'
import { check, createGame, readPage, type State } from '../../src/rules'
import type { OpenWire } from '../../src/runtime/client'
import { RulesProcess, type ProcessParts } from '../../src/runtime/process'
import { lot } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { FromRules, NewGame, PageState, ToRules } from '../../src/shared/envelopes'

export const START: NewGame = { shop: 'Da Marta', symbol: 3, main: 24, second: 9, avatar: 1, difficulty: 'normal', seed: 20261225, game: 'prova-1' }
export const PAGE: PageState = { camera: { x: 59.5, z: 76.5, floor: 0, distance: 34, turn: 1.25 } }
/** Le ore 07:00 del giorno 1 (PA-28). */
export const SEVEN = 420_000
export const go = (col: number, row: number): Command => ({ do: 'owner.go', to: lot(col, row) })
export const pause = (on: boolean): Command => ({ do: 'time.pause', on })

type Of<K extends FromRules['kind']> = Extract<FromRules, { kind: K }>

export function nodeRules(parts: Partial<ProcessParts> = {}) {
  const errors: unknown[] = []
  let sent: FromRules[] = [], listen: ((message: FromRules) => void) | null = null, number = 0
  const rules = new RulesProcess({
    post(message, give) {
      const copy = structuredClone(message, { transfer: give })
      sent.push(copy)
      listen?.(copy)
    },
    report: (error) => { errors.push(error) },
    build: 'prova', readPage, check, ...parts,
  })
  const say = (message: ToRules): void => rules.hear(structuredClone(message))
  /** Le buste arrivate dall'ultima volta. */
  const take = (): FromRules[] => { const all = sent; sent = []; return all }
  /** L'unica busta di quel tipo fra quelle arrivate dall'ultima volta. */
  const only = <K extends FromRules['kind']>(kind: K): Of<K> => {
    const all = take().filter((message): message is Of<K> => message.kind === kind)
    assert.equal(all.length, 1, `buste «${kind}»`)
    return all[0]
  }
  return {
    rules, errors, say, take, only,
    order: (command: Command): Of<'reply'>['reply'] => { say({ kind: 'command', n: ++number, command }); return only('reply').reply },
    /** Lo stesso processo in fondo al filo della pagina. */
    openWire: ((hear) => {
      listen = hear
      return { post: (message, give) => rules.hear(structuredClone(message, { transfer: give })), close: () => { listen = null } }
    }) satisfies OpenWire,
  }
}

/** Un processo con una partita già aperta, di cui la prova ha in mano lo stato. Le buste dell'apertura sono già lette. */
export function openedRules(parts: Partial<ProcessParts> = {}, state: State = createGame(START)) {
  const node = nodeRules(parts)
  node.rules.openReady = () => state
  node.say({ kind: 'open', saved: null, start: null, ready: 'questa' })
  assert.equal(node.take()[0]?.kind, 'opened')
  return { ...node, state }
}
