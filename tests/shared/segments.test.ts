import assert from 'node:assert/strict'
import test from 'node:test'
import { ACTION, NO_SHELF, NONE, readSegment, readSegments, SEGMENT_BYTES, TRUCK, VEHICLES, writeSegment } from '@/shared/frame'
import type { Segment } from '@/shared/frame'

/** L'esempio di formati.md, 4: la persona 12 va dalla casella (60, 77) a quella a nord. */
const EXAMPLE: Segment = {
  who: 12, action: ACTION.walk, atOnce: false, floor: 0, cart: null, puts: false, furniture: NONE, shelf: NO_SHELF, units: 0,
  fromX: 59.5, fromZ: 76.5, toX: 59.5, toZ: 75.5, start: 0.1, end: 0.5,
}
/** Nel blocco i numeri con la virgola hanno 32 bit: 0,1 torna come il numero più vicino che ci sta. */
const as32 = (s: Segment): Segment => ({
  ...s, fromX: Math.fround(s.fromX), fromZ: Math.fround(s.fromZ), toX: Math.fround(s.toX), toZ: Math.fround(s.toZ),
  start: Math.fround(s.start), end: Math.fround(s.end),
})
const room = (segments: number) => new DataView(new ArrayBuffer(segments * 32))

test('formati, 4: un tratto scritto e riletto dà gli stessi numeri', () => {
  const block = room(1)
  writeSegment(block, 0, EXAMPLE)
  assert.deepEqual(readSegment(block, 0), as32(EXAMPLE))
})

test('formati, 4: ogni cosa sta nei byte scritti nella tabella, con il più basso per primo', () => {
  const block = room(1)
  writeSegment(block, 0, { ...EXAMPLE, who: 0x0102, action: ACTION.stock, atOnce: true, floor: 3, cart: 'behind', puts: true, furniture: 0x0304, shelf: 6, units: 24 })
  assert.deepEqual([block.getUint8(0), block.getUint8(1)], [0x02, 0x01], 'byte 0-1: la persona')
  assert.equal(block.getUint8(2), 5 + 128, 'byte 2: l’azione, più 128 per «subito»')
  assert.equal(block.getUint8(3), 3 + 32 + 64, 'byte 3: il piano, più 32 per il carrello dietro, più 64 perché posa')
  assert.deepEqual([block.getUint8(4), block.getUint8(5)], [0x04, 0x03], 'byte 4-5: l’arredo')
  assert.equal(block.getUint8(6), 6, 'byte 6: il ripiano')
  assert.equal(block.getUint8(7), 24, 'byte 7: i pezzi')
  const numbers = [8, 12, 16, 20, 24, 28].map((at) => block.getFloat32(at, true))
  assert.deepEqual(numbers, [59.5, 76.5, 59.5, 75.5, 0.1, 0.5].map(Math.fround), 'byte 8-31: partenza, arrivo, inizio e fine')
  assert.equal(SEGMENT_BYTES, 32)
})

test('formati, 4: più tratti nello stesso blocco non si toccano', () => {
  const block = room(3)
  const many: Segment[] = [
    EXAMPLE,
    { ...EXAMPLE, who: TRUCK, action: ACTION.drive, atOnce: true, floor: 4, cart: 'ahead', furniture: 0, shelf: 255, units: 255, start: -2.5 },
    { ...EXAMPLE, who: 65_535, action: ACTION.idle, cart: 'behind' },
  ]
  // scritti al contrario: l'ordine non deve contare
  for (const index of [2, 1, 0]) writeSegment(block, index, many[index])
  assert.deepEqual(readSegments({ segments: block.buffer, count: 3 }), many.map(as32))
})

test('formati, 4: di un blocco usato di nuovo valgono solo i primi «count» tratti', () => {
  const block = room(8)
  // un messaggio vecchio, che riempiva tutto il blocco
  for (let index = 0; index < 8; index++) writeSegment(block, index, { ...EXAMPLE, who: 900 + index })
  // il messaggio nuovo ne ha due: gli altri sei sono ancora lì, e sembrano buoni
  for (const [index, who] of [[0, 1], [1, 2]]) writeSegment(block, index, { ...EXAMPLE, who })
  assert.equal(readSegment(block, 2).who, 902, 'il tratto vecchio doveva essere ancora nel blocco, se no la prova non prova niente')
  assert.deepEqual(readSegments({ segments: block.buffer, count: 2 }).map((segment) => segment.who), [1, 2])
  assert.deepEqual(readSegments({ segments: block.buffer, count: 0 }), [])
  // più tratti di quanti ce ne stanno: è un difetto di chi ha scritto il messaggio, e si deve vedere
  for (const count of [9, -1, 1.5]) assert.throws(() => readSegments({ segments: block.buffer, count }), RangeError, `count ${count}`)
})

test('formati, 4: ogni combinazione di azione, «subito», piano, carrello, e di chi posa o prende, torna uguale', () => {
  const block = room(1)
  for (const action of Object.values(ACTION)) {
    for (const atOnce of [false, true]) {
      for (const floor of [0, 1, 2, 3, 4]) {
        for (const cart of ['ahead', 'behind', null] as const) {
          for (const puts of [false, true]) {
            const segment = as32({ ...EXAMPLE, action, atOnce, floor, cart, puts })
            writeSegment(block, 0, segment)
            assert.deepEqual(readSegment(block, 0), segment)
          }
        }
      }
    }
  }
})

test('formati, 4: un numero che non entra nel suo posto ferma tutto, invece di diventare un altro numero', () => {
  const wrong: Partial<Segment>[] = [
    { who: 65_536 }, { who: -1 }, { who: 1.5 }, { floor: 16 }, { furniture: 70_000 }, { shelf: 256 }, { units: 256 },
    { fromX: Number.NaN }, { end: Number.POSITIVE_INFINITY },
  ]
  for (const change of wrong) {
    assert.throws(() => writeSegment(room(1), 0, { ...EXAMPLE, ...change }), RangeError, JSON.stringify(change))
  }
})

test('formati, 4: i numeri delle azioni non cambiano mai', () => {
  assert.deepEqual(ACTION, { idle: 0, walk: 1, run: 2, wait: 3, take: 4, stock: 5, crate: 6, build: 7, scan: 8, pay: 9, miss: 10, drive: 11, talk: 12 })
  assert.deepEqual([NONE, NO_SHELF, TRUCK], [65_535, 0, 65_000])
})

test('formati, 4: automobili, moto e biciclette hanno i loro posti, fra le persone e il camion', () => {
  const block = room(1)
  writeSegment(block, 0, { ...EXAMPLE, who: VEHICLES, action: ACTION.drive })
  assert.equal(readSegment(block, 0).who, VEHICLES)
  assert.ok(VEHICLES < TRUCK && TRUCK < NONE)
})
