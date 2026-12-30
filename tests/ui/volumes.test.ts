// I volumi che chi gioca ha scelto (SC-155): il tasto sotto un cursore, «Tutto a zero», e che cosa resta nel browser. Che cosa regola ognuno lo
// provano le prove di `tests/audio`; i cursori sullo schermo, settings.game.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { NO_VOLUMES } from '@/audio'
import type { Volumes } from '@/shared/sounds'
import { keepVolumes, keptFrom, keptVolumes, noted, pressed, turned, type KeptVolumes } from '@/ui/settings/volumes'

const FIRST: Volumes = { all: 60, tills: 40, door: 40, notices: 50, work: 40, outside: 40, people: 40, music: 40 }
/** Chi ha scelto lui tre volumi, e ha lasciato gli altri come stavano. */
const MINE: Volumes = { ...FIRST, all: 80, tills: 25, people: 10 }
const kept = (now: Volumes, before: Volumes = now): KeptVolumes => ({ now, before })

test('SC-155: il tasto sotto un cursore spegne solo quel volume, e premuto di nuovo rimette il numero di prima', () => {
  const off = pressed(kept(MINE, FIRST), 'people')
  assert.deepEqual(off.now, { ...MINE, people: 0 })
  assert.deepEqual(pressed(off, 'people').now, MINE)
  // anche «Generale», e anche se in mezzo si tocca dell'altro
  const quiet = pressed(kept(MINE, FIRST), 'all'), more = turned(quiet, 'all', 0)
  assert.deepEqual([quiet.now, pressed(more, 'all').now], [{ ...MINE, all: 0 }, MINE])
  // portato a zero con il cursore, un passo alla volta: torna dove lo si era lasciato, non al passo prima dello zero
  let slid = noted(kept(MINE))
  for (const to of [7, 3, 0]) slid = turned(slid, 'people', to)
  assert.equal(pressed(noted(slid), 'people').now.people, 10)
  // chi non ha mai avuto un numero torna a quello da cui si parte
  assert.equal(pressed(kept(NO_VOLUMES), 'notices').now.notices, 50)
})

test('SC-155: dopo «Tutto a zero» si riaccende una cosa sola, al suo volume, e «Generale» torna dove lo si teneva', () => {
  const silent: KeptVolumes = { ...noted(kept(MINE, FIRST)), now: NO_VOLUMES }
  assert.deepEqual(pressed(silent, 'tills').now, { ...NO_VOLUMES, all: 80, tills: 25 })
  assert.deepEqual(turned(silent, 'people', 5).now, { ...NO_VOLUMES, all: 80, people: 5 })
  // un'altra volta a zero, niente si perde: ognuno ha ancora il suo numero
  const again: KeptVolumes = { ...noted(silent), now: NO_VOLUMES }
  assert.equal(pressed(again, 'people').now.people, 10)
})

test('SC-155: ciò che era scritto nel browser torna uguale; ciò che non si capisce parte come la prima volta', () => {
  const written = kept({ ...MINE, people: 0 }, MINE)
  assert.deepEqual(keptFrom(JSON.stringify(written)), written)
  for (const nothing of [null, 'null', '7', '"ciao"', '[]', '{}', '{"now":null,"before":3}']) assert.deepEqual(keptFrom(nothing), kept(FIRST), String(nothing))
  assert.deepEqual(keptFrom('{"now":{"all":300,"people":-1,"door":"forte"}}'), kept({ ...FIRST, all: 100, people: 0 }, FIRST))
})

test('SC-155: scelti, i volumi si scrivono nel browser; se il browser non lascia scrivere valgono finché la pagina resta aperta', (t) => {
  const box = new Map<string, string>()
  t.mock.method(console, 'error', () => undefined)
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => box.get(key) ?? null, setItem: (key: string, value: string) => box.set(key, value) } })
  keepVolumes(kept(MINE))
  assert.deepEqual([keptVolumes(), [...box.values()].map(keptFrom)], [kept(MINE), [kept(MINE)]])
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem: () => { throw new Error('vietato') } } })
  keepVolumes(kept(NO_VOLUMES, MINE))
  assert.deepEqual(keptVolumes(), kept(NO_VOLUMES, MINE))
})
