// I volumi (AS-110, decisione 82): da dove si parte, chi regola che cosa, a zero e di nuovo da capo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIRST_VOLUMES, NO_VOLUMES, SAMPLES, turnVolume, VOLUME_OF, volumesFrom } from '../../src/audio/volumes'
import { SOUNDS, VOLUMES } from '../../src/shared/sounds'

test('AS-110: dieci volumi: si parte da 60 per tutto insieme, 50 per gli avvisi e 40 per il resto', () => {
  assert.deepEqual(FIRST_VOLUMES, { all: 60, music: 40, notices: 50, tills: 40, door: 40, steps: 40, voices: 40, work: 40, outside: 40, buttons: 40 })
  assert.deepEqual(Object.keys(FIRST_VOLUMES), VOLUMES)
})
test('AS-110: ogni suono ha il suo volume, e ogni volume regola qualcosa: passi, voci e porta da soli', () => {
  const ruled = (volume: string): string[] => SOUNDS.filter((name) => VOLUME_OF[name] === volume)
  assert.deepEqual(ruled('steps'), ['steps'])
  assert.deepEqual(ruled('voices'), ['chatter'])
  assert.deepEqual(ruled('door'), ['entranceDoor', 'shopOpen', 'shopClose'])
  assert.deepEqual(ruled('tills'), ['scanner', 'sale'])
  assert.deepEqual(ruled('notices'), ['warning', 'urgent', 'levelUp'])
  assert.deepEqual(VOLUMES.filter((volume) => !ruled(volume).length), ['all', 'music'])
  // la prova di una barra è uno dei suoni che regola
  for (const [volume, sound] of Object.entries(SAMPLES)) if (volume !== 'all') assert.equal(VOLUME_OF[sound], volume)
})
test('AS-110: «Tutto a zero» li porta tutti a zero; poi basta alzare la sola cosa che si vuole sentire', () => {
  assert.deepEqual(Object.values(NO_VOLUMES), VOLUMES.map(() => 0))
  assert.deepEqual(turnVolume(NO_VOLUMES, 'tills', 30), { ...NO_VOLUMES, all: 60, tills: 30 })
  // «Generale» a zero ci resta se si abbassa un'altra barra, o se è proprio lui che si sposta
  assert.deepEqual(turnVolume({ ...FIRST_VOLUMES, all: 0 }, 'steps', 0), { ...FIRST_VOLUMES, all: 0, steps: 0 })
  assert.deepEqual(turnVolume(FIRST_VOLUMES, 'all', 0), { ...FIRST_VOLUMES, all: 0 })
  assert.deepEqual(turnVolume({ ...FIRST_VOLUMES, all: 25 }, 'steps', 80), { ...FIRST_VOLUMES, all: 25, steps: 80 })
})
test('AS-110: i volumi tenuti da parte si riaprono, anche se una fase ne ha aggiunti altri; ciò che non si capisce parte come la prima volta', () => {
  const mine = { ...FIRST_VOLUMES, steps: 0, all: 80 }
  assert.deepEqual(volumesFrom(JSON.parse(JSON.stringify(mine))), mine)
  assert.deepEqual(volumesFrom({ steps: 0, sparito: 12 }), { ...FIRST_VOLUMES, steps: 0 })
  assert.deepEqual(volumesFrom({ steps: 180, tills: -4, door: '7', work: NaN, voices: 33.4 }), { ...FIRST_VOLUMES, steps: 100, tills: 0, voices: 33 })
  for (const broken of [null, undefined, 'ciao', 7, []]) assert.deepEqual(volumesFrom(broken), FIRST_VOLUMES)
})
