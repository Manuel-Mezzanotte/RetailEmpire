// Quale partita si perde aprendone un'altra (PA-97), e quando una risposta non vale più.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ShownCopy, SlotsView } from '@/save/client'
import { allIn, copyIn, factsOf, lostBy, madeAt, seenIn, stillHolds } from '@/ui/game-page/copies'
import { VIA_ROMA } from '@/stand-in/server'

const copy = (save: string, base: string | null = null, name: string | null = null): ShownCopy => ({ save, base, name, summary: VIA_ROMA, savedAt: null, picture: false })
const view = (...slots: SlotsView['slots']): SlotsView => ({ slots, last: null, known: true, waiting: [], asking: [], onSite: slots.map((one) => one && { ...one, savedAt: '' }) as unknown as SlotsView['onSite'], here: [] })

test('PA-97: aprendo lo slot 2 o 3 si perde la partita dello slot 1, tranne quando è vuoto o contiene ancora la copia fatta subito prima di quella che si apre', () => {
  const there = copy('a', 'z')
  assert.equal(lostBy(view(there, copy('b', 'x'), null), copy('b', 'x')), there)
  assert.equal(lostBy(view(null, copy('b', 'x'), null), copy('b', 'x')), null)
  assert.equal(lostBy(view(there, copy('b', 'a'), null), copy('b', 'a')), null, 'la stessa partita, un momento dopo')
  assert.equal(lostBy(view(there, copy('b', 'z'), null), copy('b', 'z')), there, 'la stessa partita, ma lo slot 1 è andato avanti')
})

test('PA-29: una partita nuova fa perdere quella dello slot 1, qualunque sia', () => {
  const there = copy('a')
  assert.equal(lostBy(view(there, null, null), null), there)
  assert.equal(lostBy(view(null, copy('b'), copy('c')), null), null)
  assert.equal(lostBy(null, null), null)
})

test('PA-109: una risposta vale finché negli slot c’è ciò che si era letto', () => {
  const now = view(copy('a'), copy('b'), null)
  assert.ok(stillHolds(now, { saw: 'a', keepIn: null }))
  assert.ok(stillHolds(now, { saw: 'a', keepIn: { slot: 2, saw: 'b' } }))
  assert.ok(stillHolds(now, { saw: 'a', keepIn: { slot: 3, saw: null } }))
  assert.equal(stillHolds(now, { saw: 'c', keepIn: null }), false, 'nello slot 1 c’è un’altra partita')
  assert.equal(stillHolds(now, { saw: 'a', keepIn: { slot: 2, saw: null } }), false, 'lo slot 2 non è più vuoto')
  assert.equal(stillHolds(now, { saw: 'a', keepIn: { slot: 3, saw: 'c' } }), false, 'nello slot 3 non c’è più quella')
})

test('di una copia si dicono il negozio, il momento e il saldo, e il nome se l’ha scritto il giocatore', () => {
  assert.deepEqual(factsOf(copy('a')), { name: '', shop: 'Via Roma', now: 48_420_000, balance: 3_012_000 })
  assert.equal(factsOf(copy('a', null, 'Prima del nuovo piano')).name, 'Prima del nuovo piano')
  assert.deepEqual([copyIn(null, 1), copyIn(view(copy('a'), null, null), 2)], [null, null])
})

test('PA-98: eliminando uno slot si vedono la copia del sito e quelle che aspettano qui, dalla più nuova, e si elimina solo ciò che si è visto', () => {
  const [old, newer, other] = [copy('b'), copy('c'), copy('d')], now = { ...view(null, copy('a'), null), here: [{ slot: 2, copy: old, madeAt: '1' }, { slot: 3, copy: other, madeAt: '2' }, { slot: 2, copy: newer, madeAt: '3' }] } as const satisfies SlotsView
  assert.deepEqual(allIn(now, 2).map(({ save }) => save), ['c', 'b', 'a'])
  assert.deepEqual(seenIn(now, 2), { slot: 2, saw: 'a', copies: ['b', 'c'] })
  assert.deepEqual([allIn(now, 1), seenIn(now, 3)], [[], { slot: 3, saw: null, copies: ['d'] }])
  assert.equal(madeAt(now, newer), '3')
})
