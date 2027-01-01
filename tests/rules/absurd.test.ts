// Mosse che nessuna schermata manda, finché una non ha un difetto: si rifiutano, e la partita resta com'era fino all'ultimo numero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, fingerprint, type State } from '../../src/rules'
import { lot } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import type { Reply } from '../../src/shared/reasons'
import { shopWith } from './placing'

/** Un negozio con uno scaffale pronto, un acquisto in viaggio e il proprietario a metà strada: c'è qualcosa da rovinare. */
function lively(): State {
  const state = shopWith(['wall-shelf-small', 9, 9, 2])
  assert.ok(apply(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(5, 9), facing: 2 }, cost: 15_000 }).ok)
  assert.ok(apply(state, { do: 'owner.go', to: lot(3, 4) }).ok)
  advance(state, state.now + 1_300)
  return state
}
/** Lo scaffale pronto, e quello comprato. */
const [READY, SHELF] = lively().furniture.slice(-2).map(({ id }) => id)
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
      refused({ do: 'furniture.move', furniture: SHELF, place: { ...PLACE, [field]: odd } })
    }
    refused({ do: 'furniture.buy', model: 'wall-shelf-small', place: PLACE, cost: odd })
    refused({ do: 'furniture.buy', model: odd, place: PLACE, cost: 15_000 })
    refused({ do: 'furniture.move', furniture: odd, place: PLACE })
    refused({ do: 'furniture.sell', furniture: odd, value: 4_500 })
    refused({ do: 'furniture.sell', furniture: SHELF, value: odd })
    refused({ do: 'goods.order', lines: odd, cost: 2_200 })
    refused({ do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: odd })
    for (const field of ['product', 'crates']) refused({ do: 'goods.order', lines: [{ product: 'rice', crates: 1, [field]: odd }], cost: 2_200 })
    refused({ do: 'shelf.assign', furniture: odd, shelves: [1], product: 'rice' })
    for (const shelves of [odd, [odd], [1, odd]]) refused({ do: 'shelf.assign', furniture: READY, shelves, product: 'rice' })
    if (odd !== null) refused({ do: 'shelf.assign', furniture: READY, shelves: [1], product: odd })          // `null` toglie il cartellino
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
  for (const nothing of [undefined, null, 'owner.stop', 7, []]) refused(nothing, 'impossible')
})
test('regole, 11: nemmeno il nome di una funzione di JavaScript è una mossa', () => {
  for (const name of ['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__']) refused({ do: name }, 'impossible')
  for (const kind of ['toString', '__proto__', '', undefined]) refused({ do: 'owner.work', work: { kind, furniture: SHELF } }, 'impossible')
})
/** Una mossa buona per ognuna di quelle costruite: chi ne aggiunge una la mette qui. */
const GOOD: { readonly [Name in Command['do']]?: Extract<Command, { do: Name }> } = {
  'time.pause': { do: 'time.pause', on: true },
  'furniture.buy': { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(7, 9), facing: 2 }, cost: 15_000 },
  'furniture.move': { do: 'furniture.move', furniture: SHELF, place: { ...lot(7, 9), facing: 2 } },
  'furniture.sell': { do: 'furniture.sell', furniture: SHELF, value: 4_500 },
  'goods.order': { do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 },
  'shelf.assign': { do: 'shelf.assign', furniture: READY, shelves: [1], product: 'rice' },
  'owner.go': { do: 'owner.go', to: lot(3, 6) },
  'owner.stop': { do: 'owner.stop' },
  'owner.work': { do: 'owner.work', work: { kind: 'build', furniture: SHELF } },
}
test('regole, 11: una mossa a cui manca un pezzo, o con un pezzo di un altro tipo, si rifiuta come impossibile', () => {
  let pieces = 0
  for (const command of Object.values(GOOD)) {
    for (const [name, value] of Object.entries(command)) {
      if (name === 'do') continue
      pieces += 1
      for (const missing of [undefined, null, 'x', {}, []]) if (missing !== null || name !== 'product') refused({ ...command, [name]: missing }, 'impossible')
      refused(Object.fromEntries(Object.entries(command).filter(([key]) => key !== name)), 'impossible')
      if (typeof value !== 'object') continue
      for (const inner of Object.keys(value)) refused({ ...command, [name]: { ...value, [inner]: undefined } }, 'impossible')
    }
  }
  assert.equal(pieces, 15)
})
test('regole, 11: un pezzo in più in una mossa non conta, e nella partita non entra', () => {
  for (const command of Object.values(GOOD)) {
    const wider = (value: unknown): unknown => (Array.isArray(value) ? value.map(wider) : typeof value === 'object' ? { ...value, more: 1 } : value)
    const more = Object.fromEntries(Object.entries(command).map(([name, value]) => [name, wider(value)]))
    const [state, same] = [lively(), lively()]
    // il pacco arriva dopo un'ora: prima non si vende e non si monta
    for (const shop of [state, same]) if (!['furniture.buy', 'furniture.move'].includes(command.do)) advance(shop, shop.now + 60_000)
    assert.deepEqual([send(same, command).ok, send(state, { ...more, more: 1 }).ok], [true, true], command.do)
    assert.equal(fingerprint(state), fingerprint(same), command.do)
    assert.deepEqual(check(state), [])
  }
})
test('PA-43: la pausa si mette o si toglie, altro non c’è', () => {
  for (const on of [undefined, null, 'no', 1, {}]) refused({ do: 'time.pause', on }, 'impossible')
})
test('regole, 1: dopo una mossa accettata la partita si può sempre salvare', () => {
  const state = lively()
  const reply = send(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(7, 9), floor: -0, facing: 2 }, cost: 15_000 })
  if (reply.ok) assert.doesNotThrow(() => fingerprint(state))
})
