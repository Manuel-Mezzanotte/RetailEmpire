// Mosse che nessuna schermata manda, finché una non ha un difetto: si rifiutano, e la partita resta com'era fino all'ultimo numero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, fingerprint, type State } from '../../src/rules'
import { lot } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { Reply } from '../../src/shared/reasons'
import { newShop } from './shop'

/** Un negozio con un acquisto in viaggio e il proprietario a metà strada: c'è qualcosa da rovinare. */
function lively(): State {
  const state = newShop()
  assert.ok(apply(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(5, 9), facing: 2 }, cost: 15_000 }).ok)
  assert.ok(apply(state, { do: 'owner.go', to: lot(3, 4) }).ok)
  advance(state, state.now + 1_300)
  return state
}
const send = (state: State, command: unknown): Reply => apply(state, command as Command)
/** La mossa si rifiuta, con un motivo, e non cambia niente: né adesso, né da lì a un'ora. */
function refused(command: unknown, why?: string): void {
  const state = lively(), same = lively(), text = JSON.stringify(command) ?? String(command)
  const reply = send(state, command)
  assert.equal(reply.ok, false, `accettata: ${text}`)
  if (why && !reply.ok) assert.equal(reply.why.code, why, text)
  assert.equal(fingerprint(state), fingerprint(same), text)
  advance(state, state.now + 60_000)
  advance(same, same.now + 60_000)
  assert.equal(fingerprint(state), fingerprint(same), `un’ora dopo: ${text}`)
}
const ODD = [Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5, 1e9, 2 ** 53, '3', '', null, undefined, {}, [], true]
const PLACE = { ...lot(7, 9), facing: 2 }

test('regole, 11: una mossa con un numero assurdo si rifiuta e non cambia niente', () => {
  for (const odd of ODD) {
    // un clic fuori dal lotto vale: ci si avvicina quanto si può
    if (!Number.isInteger(odd)) for (const field of ['col', 'row', 'floor']) refused({ do: 'owner.go', to: { ...lot(3, 6), [field]: odd } })
    for (const field of ['col', 'row', 'floor', 'facing']) {
      refused({ do: 'furniture.buy', model: 'wall-shelf-small', place: { ...PLACE, [field]: odd }, cost: 15_000 })
      refused({ do: 'furniture.move', furniture: 53, place: { ...PLACE, [field]: odd } })
    }
    refused({ do: 'furniture.buy', model: 'wall-shelf-small', place: PLACE, cost: odd })
    refused({ do: 'furniture.buy', model: odd, place: PLACE, cost: 15_000 })
    refused({ do: 'furniture.move', furniture: odd, place: PLACE })
    refused({ do: 'furniture.sell', furniture: odd, value: 4_500 })
    refused({ do: 'furniture.sell', furniture: 53, value: odd })
  }
})

test('regole, 11: un clic lontanissimo non rovina niente', () => {
  for (const far of [-1, 0, 121, 1e9, 2 ** 53 - 1]) for (const field of ['col', 'row', 'floor']) {
    const state = lively()
    send(state, { do: 'owner.go', to: { ...lot(3, 6), [field]: far } })
    for (let minute = 0; minute < 30; minute++) advance(state, state.now + 1_000)
    assert.deepEqual(check(state), [], `${field}: ${far}`)
  }
})

test('regole, 11: una mossa che non esiste si rifiuta come impossibile', () => {
  for (const name of ['owner.fly', '', 'time', 'furniture', undefined, null, 7]) refused({ do: name }, 'impossible')
})
test('regole, 11: nemmeno il nome di una funzione di JavaScript è una mossa', { todo: 'prova-basi-b, 5: si rompe, e la partita si ferma' }, () => {
  for (const name of ['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__']) refused({ do: name }, 'impossible')
})
test('regole, 11: una mossa a cui manca un pezzo si rifiuta come impossibile', { todo: 'prova-basi-b, 5: si rompe, e la partita si ferma' }, () => {
  for (const missing of [undefined, null]) {
    refused({ do: 'owner.go', to: missing }, 'impossible')
    refused({ do: 'furniture.buy', model: 'wall-shelf-small', place: missing, cost: 15_000 }, 'impossible')
    refused({ do: 'furniture.move', furniture: 53, place: missing }, 'impossible')
  }
})
test('PA-43: la pausa si mette o si toglie, altro non c’è', { todo: 'prova-basi-b, 5: un valore qualsiasi si accetta, e toglie o mette la pausa' }, () => {
  for (const on of [undefined, null, 'no', 1, {}]) refused({ do: 'time.pause', on }, 'impossible')
})
test('regole, 1: dopo una mossa accettata la partita si può sempre salvare', { todo: 'prova-basi-b, 5: un −0 nel posto si accetta, e poi l’impronta non si calcola più' }, () => {
  const state = lively()
  const reply = send(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(7, 9), floor: -0, facing: 2 }, cost: 15_000 })
  if (reply.ok) assert.doesNotThrow(() => fingerprint(state))
})
