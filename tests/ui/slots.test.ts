// Le fasce di un giorno (capitolo 1, PA-58; capitolo 8, SC-135): quali ore si possono scegliere. Come si vedono lo guarda opening.game.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Opening } from '@/shared/commands'
import { apart, endsOf, kindOf, openFor, slotsToStart, startsOf, withClosure, withoutClosure, withTime, type Slots } from '@/ui/opening/slots'

const h = (hours: number): number => hours * 60
const day = (...hours: readonly (readonly [from: number, to: number])[]): Slots => hours.map(([from, to]): Opening => ({ from: h(from), to: h(to) }))
const LUNCH = day([8, 13], [15, 20])

test('SC-135: di una fascia si scelgono solo le ore, ogni mezz’ora, che non la fanno toccare o accavallare con le vicine', () => {
  const starts = startsOf(LUNCH, 1), ends = endsOf(LUNCH, 0)
  assert.deepEqual([startsOf(LUNCH, 0).at(0), startsOf(LUNCH, 0).at(-1), endsOf(LUNCH, 1).at(0), endsOf(LUNCH, 1).at(-1)], [0, h(12.5), h(15.5), h(24)])
  assert.deepEqual([starts[0], starts[1], starts.at(-1), ends[0], ends.at(-1)], [h(13.5), h(14), h(19.5), h(8.5), h(14.5)])
  // qualunque si scelga, le regole vere la accettano: in ordine, staccate, dentro il giorno
  for (const [i, slot] of LUNCH.entries()) {
    for (const from of startsOf(LUNCH, i)) assert.ok(isFine(LUNCH.with(i, { ...slot, from })), `dalle ${from}`)
    for (const to of endsOf(LUNCH, i)) assert.ok(isFine(LUNCH.with(i, { ...slot, to })), `alle ${to}`)
  }
})

test('SC-135: «Aggiungi una chiusura» divide in due la fascia più lunga, con la pausa del pranzo se ci sta; mai più di tre fasce, e mai dove non c’è posto', () => {
  assert.deepEqual(withClosure(day([8, 20])), LUNCH)
  assert.deepEqual(withClosure(day([0, 24])), day([0, 13], [15, 24]))
  // il pranzo non ci sta: in mezzo alla fascia, un terzo di quanto dura
  assert.deepEqual(withClosure(day([8, 13], [15, 20])), day([8, 9.5], [11, 13], [15, 20]))
  assert.deepEqual(withClosure(day([14, 22])), day([14, 17], [19, 22]))
  assert.deepEqual(withClosure(day([8, 9.5])), day([8, 8.5], [9, 9.5]))
  assert.equal(withClosure(day([8, 9])), null)
  assert.equal(withClosure([]), null)
  assert.equal(withClosure(day([1, 6], [8, 12], [13, 20])), null)
  for (let from = 0; from < 24; from += 0.5) for (let to = from + 1.5; to <= 24; to += 0.5) assert.ok(isFine(withClosure(day([from, to])) ?? assert.fail()), `${from}–${to}`)
  assert.deepEqual([withoutClosure(LUNCH, 1), openFor(LUNCH)], [day([8, 20]), h(10)])
})

test('SC-135: tirando un bordo l’ora va alla mezz’ora più vicina, e si ferma prima di toccare un’altra fascia', () => {
  assert.deepEqual(withTime(LUNCH, 0, 'to', h(10) + 14), day([8, 10], [15, 20]))
  assert.deepEqual(withTime(LUNCH, 0, 'to', h(23)), day([8, 14.5], [15, 20]))
  assert.deepEqual(withTime(LUNCH, 0, 'to', 0), day([8, 8.5], [15, 20]))
  assert.deepEqual(withTime(LUNCH, 1, 'from', h(2)), day([8, 13], [13.5, 20]))
  assert.deepEqual([withTime(LUNCH, 0, 'from', -500), withTime(LUNCH, 1, 'to', 9_999)], [day([0, 13], [15, 20]), day([8, 13], [15, 24])])
})

test('SC-135: le ore scritte sulla linea non si coprono, e quelle lontane restano sul loro punto', () => {
  assert.deepEqual(apart([480, 720], 150, 60), [480, 720])
  assert.deepEqual(apart([480, 510, 540], 150, 60), [480, 630, 780])
  assert.deepEqual(apart([0, 30], 150, 60), [60, 210])
  assert.deepEqual(apart([1_350, 1_380, 1_440], 150, 60), [1_080, 1_230, 1_380])
})

test('SC-135: un giorno è chiuso, a orario o aperto 24 ore; e uno che si riapre comincia dalle fasce di un altro', () => {
  assert.deepEqual([[], day([0, 24]), day([0, 12]), LUNCH].map(kindOf), ['closed', 'always', 'slots', 'slots'])
  assert.deepEqual(slotsToStart([[], day([0, 24]), LUNCH, day([8, 20])]), LUNCH)
  assert.deepEqual(slotsToStart([[], day([0, 24])]), day([8, 20]))
})

/** PA-58, riscritta a mano: al massimo tre, all'ora o alla mezz'ora, che non si toccano. */
function isFine(slots: Slots): boolean {
  return slots.length <= 3 && slots.every(({ from, to }, i) => from >= 0 && to <= 1_440 && from < to && from % 30 === 0 && to % 30 === 0 && (i === 0 || slots[i - 1].to < from))
}
