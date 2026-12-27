// Le fasce di un giorno (capitolo 1, PA-58; capitolo 8, SC-135): quali ore si possono scegliere. Come si vedono lo guarda opening.game.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Opening } from '@/shared/commands'
import { endsOf, kindOf, slotsToStart, startsOf, withOneMore, type Slots } from '@/ui/opening/slots'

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

test('SC-135: «Aggiungi una fascia» la mette dove sta, la pausa del pranzo per prima; mai più di tre, e mai dove non c’è posto', () => {
  assert.deepEqual(withOneMore(day([8, 13])), LUNCH)
  assert.deepEqual(withOneMore(day([8, 20])), day([8, 20], [22, 24]))
  // dopo l'ultima non c'è posto: nel primo buco, o prima di tutte
  assert.deepEqual(withOneMore(day([8, 12], [16, 24])), day([8, 12], [14, 15.5], [16, 24]))
  assert.deepEqual(withOneMore(day([8, 24])), day([2.5, 7.5], [8, 24]))
  assert.deepEqual(withOneMore(day([8, 23])), day([8, 23], [23.5, 24]))
  assert.equal(withOneMore(day([0, 24])), null)
  assert.equal(withOneMore(day([1, 2], [3, 4], [5, 6])), null)
  for (let from = 0; from < 24; from += 0.5) for (let to = from + 0.5; to <= 24; to += 0.5) assert.ok(isFine(withOneMore(day([from, to])) ?? []), `${from}–${to}`)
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
