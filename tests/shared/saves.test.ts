// La busta di una copia, byte per byte: la forma è quella di docs/tecnica/salvataggi.md, 2, riscritta qui a mano.
import assert from 'node:assert/strict'
import test from 'node:test'
import { FORMAT } from '@/rules'
import { FORMAT as TAKEN } from '@/server/saves/shapes'
import { BadSave, packSave, readSave, REFUSAL_STATUS, SAVE_LIMITS, type SaveHeader } from '@/shared/saves'

const HEADER: Omit<SaveHeader, 'picture' | 'file'> = {
  save: '7c9e6679-7425-40de-944b-e07fc1f90ae7', after: null, base: null, kept: null,
  game: '16fd2706-8baf-433b-82eb-8c7fada847da', window: '6ba7b810-9dad-41d1-80b4-00c04fd430c8',
  name: 'Prima del nuovo piano',
  summary: { shop: 'Più buono è', symbol: 3, main: 4, second: 17, now: 48_420_000, balance: 3_012_000, level: 4, format: 1, build: 'a1b2c3d' },
}
const PICTURE = Uint8Array.of(0xff, 0xd8, 0xff, 9), FILE = Uint8Array.of(0x1f, 0x8b, 1, 2, 3)
/** Una busta fatta a mano: le quattro lettere, la lunghezza con il byte più basso per primo, la testata, e il resto. */
function byHand(head: string, rest: readonly number[], long = new TextEncoder().encode(head).length, letters = 'RES1') {
  return Uint8Array.of(...Buffer.from(letters), long & 255, (long >> 8) & 255, (long >> 16) & 255, long >>> 24, ...new TextEncoder().encode(head), ...rest)
}

test('formati, la busta: RES1, la lunghezza della testata, la testata in JSON, l’immagine, la partita', () => {
  const head = JSON.stringify({ ...HEADER, picture: 4, file: 5 })
  assert.deepEqual(packSave(HEADER, PICTURE, FILE), byHand(head, [...PICTURE, ...FILE]))
  assert.ok(head.length !== new TextEncoder().encode(head).length, 'la testata deve avere una lettera accentata, che pesa due byte')
})

test('formati, la busta: riletta è uguale, con l’immagine e senza', () => {
  assert.deepEqual(readSave(packSave(HEADER, PICTURE, FILE)), { header: { ...HEADER, picture: 4, file: 5 }, picture: PICTURE, file: FILE })
  assert.deepEqual(readSave(packSave(HEADER, null, FILE)), { header: { ...HEADER, picture: 0, file: 5 }, picture: null, file: FILE })
  // anche se i suoi byte stanno in mezzo a un blocco più grande
  const inside = new Uint8Array([7, 7, 7, ...packSave(HEADER, PICTURE, FILE), 7]).subarray(3, -1)
  assert.deepEqual(readSave(inside).file, FILE)
})

test('formati, la busta: se non è intera, o ha qualcosa in più, non si legge', () => {
  const good = packSave(HEADER, PICTURE, FILE)
  for (let long = 0; long < good.length; long++) assert.throws(() => readSave(good.slice(0, long)), BadSave, `letta anche tagliata a ${long} byte`)
  const head = JSON.stringify({ picture: 0, file: 1 })
  assert.deepEqual(readSave(byHand(head, [1])).file, Uint8Array.of(1), 'quella buona, da cui vengono le altre')
  const bad: Record<string, Uint8Array<ArrayBuffer>> = {
    'un byte in più': byHand(head, [1, 2]),
    'altre lettere': byHand(head, [1], undefined, 'RES2'),
    'una testata più corta di com’è': byHand(head, [1], head.length - 1),
    'non è JSON': byHand('{ picture: 0, file: 1 }', [1]),
    'solo null': byHand('null', [1]),
    'senza il peso dell’immagine': byHand('{"file":1}', [1]),
    'un peso negativo': byHand('{"picture":-1,"file":2}', [1]),
    'mezzo byte': byHand('{"picture":0.5,"file":0.5}', [1]),
    'un peso scritto fra virgolette': byHand('{"picture":"0","file":1}', [1]),
    'senza la partita': byHand('{"picture":1,"file":0}', [1]),
    'una lettera a metà': byHand('{"picture":0,"file":1,"x":"?"}', [1]).map((byte) => (byte === 0x3f ? 0xc3 : byte)),
  }
  for (const [what, bytes] of Object.entries(bad)) assert.throws(() => readSave(bytes), BadSave, what)
})

test('formati, la busta: la testata pesa al massimo 16 kB, e i limiti sono quelli del database', () => {
  assert.deepEqual(SAVE_LIMITS, { header: 16_384, picture: 40_960, file: 3_145_728 })
  const long = (bytes: number) => JSON.stringify({ picture: 0, file: 1, x: '' }).replace('""', `"${'a'.repeat(bytes - 29)}"`)
  assert.equal(long(16_384).length, 16_384)
  readSave(byHand(long(16_384), [1]))
  assert.throws(() => readSave(byHand(long(16_385), [1])), BadSave)
})

test('formati, i no del sito: ogni codice ha il suo numero', () => {
  assert.deepEqual(REFUSAL_STATUS, {
    NEWER_COPY: 409, PLAYING_ELSEWHERE: 409, ACCOUNT_CHANGED: 409, AUTH_REQUIRED: 401, WRONG_CREDENTIALS: 401, SIGN_UP_REFUSED: 422,
    FOREIGN_ORIGIN: 403, NOT_FOUND: 404, INVALID_INPUT: 400, PAYLOAD_TOO_LARGE: 413, TOO_MANY_REQUESTS: 429,
    DISK_FULL: 503, BUSY: 503, UNAVAILABLE: 503,
  })
})

test('salvataggi, 3: il sito prende le partite fino al formato che scrivono le regole', () => {
  assert.equal(TAKEN, FORMAT)
})
