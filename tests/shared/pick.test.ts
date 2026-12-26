import assert from 'node:assert/strict'
import test from 'node:test'
import { pick, STREAM, textId } from '@/shared/dice'

// I tiri sono quelli di dice.test.ts, calcolati fuori dal gioco; qui, a mano: tiro × n, diviso 4 294 967 296, senza la virgola.
// Se `pick` cambiasse modo di scegliere, per esempio con il resto della divisione, ogni partita cominciata avrebbe un'altra sorte.
test('regole, 4: pick sceglie sempre allo stesso modo, e i valori sono questi', () => {
  assert.equal(pick(6, 0, STREAM.minute), 5)
  assert.equal(pick(100, 1, STREAM.minute, 0, 1), 58)
  assert.equal(pick(1_000, 7311, STREAM.needed, 12, 5, textId('fresh-milk')), 813)
  assert.equal(pick(48, 123_456_789, STREAM.fromShelves, -1, 2, 3), 34)
  assert.equal(pick(100, 4_294_967_295, STREAM.maxPrice, 129, 365), 11)
  assert.equal(pick(1, 4_294_967_295, STREAM.maxPrice, 129, 365), 0)
})
