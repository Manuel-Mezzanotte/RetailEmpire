// I volumi (AS-110, decisioni 82 e 92): da dove si parte, chi regola che cosa, a zero e di nuovo da capo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIRST_VOLUMES, NO_VOLUMES, SAMPLES, turnVolume, VOLUME_OF, volumesFrom } from '../../src/audio/volumes'
import { SOUNDS, VOLUMES } from '../../src/shared/sounds'

test('AS-110: sette volumi, e la musica che arriva dopo: si parte da 60 per tutto insieme, 50 per gli avvisi e 40 per il resto', () => {
  assert.deepEqual(FIRST_VOLUMES, { all: 60, tills: 40, door: 40, notices: 50, work: 40, outside: 40, people: 40, music: 40 })
  assert.deepEqual(Object.keys(FIRST_VOLUMES), VOLUMES)
})
test('AS-110: ogni suono ha il suo volume, e ogni volume regola qualcosa', () => {
  const ruled = (volume: string): string[] => SOUNDS.filter((name) => VOLUME_OF[name] === volume)
  assert.deepEqual(ruled('door'), ['shopOpen', 'shopClose', 'entranceDoor'])
  assert.deepEqual(ruled('tills'), ['scanner', 'sale'])
  assert.deepEqual(ruled('notices'), ['warning', 'urgent', 'levelUp'])
  assert.deepEqual(ruled('work'), ['place', 'denied', 'build', 'ready'])
  assert.deepEqual(ruled('outside'), ['truckArrive', 'truckLeave'])
  assert.deepEqual(VOLUMES.filter((volume) => !ruled(volume).length), ['all', 'people', 'music'])
  // la prova di una barra è uno dei suoni che regola
  for (const [volume, sound] of Object.entries(SAMPLES)) if (volume !== 'all') assert.equal(VOLUME_OF[sound], volume)
})
test('AS-110: «Tutto a zero» li porta tutti a zero; poi basta alzare la sola cosa che si vuole sentire', () => {
  assert.deepEqual(Object.values(NO_VOLUMES), VOLUMES.map(() => 0))
  assert.deepEqual(turnVolume(NO_VOLUMES, 'tills', 30), { ...NO_VOLUMES, all: 60, tills: 30 })
  // «Generale» a zero ci resta se si abbassa un'altra barra, o se è proprio lui che si sposta
  assert.deepEqual(turnVolume({ ...FIRST_VOLUMES, all: 0 }, 'people', 0), { ...FIRST_VOLUMES, all: 0, people: 0 })
  assert.deepEqual(turnVolume(FIRST_VOLUMES, 'all', 0), { ...FIRST_VOLUMES, all: 0 })
})
test('AS-110: chi ha i volumi di prima tiene quelli che ci sono ancora; i nuovi partono come la prima volta, o da zero se aveva spento tutto', () => {
  const old = { all: 80, music: 40, notices: 0, tills: 25, door: 40, steps: 10, work: 70, outside: 0, buttons: 90 }
  assert.deepEqual(volumesFrom(old), { all: 80, tills: 25, door: 40, notices: 0, work: 70, outside: 0, people: 40, music: 40 })
  assert.deepEqual(volumesFrom(Object.fromEntries(Object.keys(old).map((name) => [name, 0]))), NO_VOLUMES)
  const mine = { ...FIRST_VOLUMES, people: 0, all: 80 }
  assert.deepEqual(volumesFrom(JSON.parse(JSON.stringify(mine))), mine)
  assert.deepEqual(volumesFrom({ people: 180, tills: -4, door: '7', work: NaN, outside: 33.4 }), { ...FIRST_VOLUMES, people: 100, tills: 0, outside: 33 })
  for (const broken of [null, undefined, 'ciao', 7, []]) assert.deepEqual(volumesFrom(broken), FIRST_VOLUMES)
})
