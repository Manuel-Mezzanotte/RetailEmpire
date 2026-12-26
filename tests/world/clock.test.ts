import assert from 'node:assert/strict'
import test from 'node:test'
import { ViewClock } from '../../src/world/clock'

/** Fa andare insieme le regole, dieci messaggi al secondo, e la vista, sessanta fotogrammi. `null`: quel messaggio non arriva. */
function play(clock: ViewClock, seconds: number, message: (step: number) => { now: number; pace?: number; paused?: boolean } | null): number[] {
  const seen: number[] = []
  for (let i = 0; i < seconds * 60; i++) {
    if (i % 6 === 0) {
      const next = message(i / 6)
      if (next) clock.message(next.now, next.pace ?? 1, next.paused ?? false)
    }
    clock.tick(1 / 60)
    seen.push(clock.time)
  }
  return seen
}

test('negozio-3d, 7.2: la vista sta 0,2 secondi indietro rispetto alle regole, e ci resta', () => {
  const clock = new ViewClock()
  clock.start(480_000, 1, false)
  assert.equal(clock.time, 480)
  play(clock, 5, (step) => ({ now: 480_000 + step * 100 }))
  assert.ok(Math.abs(clock.lag - 0.2) < 0.06, `ritardo ${clock.lag}`)
})

test('negozio-3d, 7.2: se un messaggio tarda la vista non torna indietro e non si ferma', () => {
  const clock = new ViewClock()
  clock.start(0, 1, false)
  // un messaggio su dieci salta, e le sue novità arrivano con il seguente
  const seen = play(clock, 10, (step) => (step % 10 === 9 ? null : { now: step * 100 })).slice(60)
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1], `fermo o indietro al fotogramma ${i}`)
})

test('negozio-3d, 7.2: dopo un blocco del browser si salta a 0,2 secondi dalle regole, non si corre', () => {
  const clock = new ViewClock()
  clock.start(0, 1, false)
  clock.message(4_000, 1, false)
  clock.tick(1 / 60)
  assert.equal(clock.time, 3.8)
})

test('negozio-3d, 7.2: fino a un secondo e mezzo di ritardo si accelera, al massimo di un quarto; oltre si salta', () => {
  /** Quanta strada fa la vista in un decimo di secondo, se le regole sono avanti di `lag` secondi. */
  const covered = (lag: number): number => {
    const clock = new ViewClock()
    clock.start(0, 1, false)
    clock.message(lag * 1000, 1, false)
    clock.tick(0.1)
    return Math.round(clock.time * 10_000) / 10_000
  }
  assert.deepEqual([0.2, 0.4, 0.6, 0.7, 1.4].map(covered), [0.1, 0.11, 0.12, 0.125, 0.125])
  assert.equal(covered(1.6), 1.4)
  // con poco da parte si rallenta: a un decimo dalle regole va al 95%
  const clock = new ViewClock()
  clock.start(0, 1, false)
  clock.message(200, 1, false)
  clock.tick(0.1)
  clock.tick(0.1)
  assert.ok(Math.abs(clock.time - 0.195) < 1e-9, `${clock.time}`)
})

test('PA-43: in pausa la vista raggiunge le regole e si ferma lì, senza superarle', () => {
  const clock = new ViewClock()
  clock.start(0, 1, false)
  play(clock, 2, (step) => ({ now: step * 100 }))
  clock.message(2_000, 1, true)
  assert.equal(clock.still, false)
  for (let i = 0; i < 60; i++) clock.tick(1 / 60)
  assert.equal(clock.time, 2)
  assert.equal(clock.still, true)
  // alla ripresa si aspetta di avere di nuovo 0,2 secondi da parte
  clock.message(2_100, 1, false)
  clock.tick(1 / 60)
  assert.equal(clock.time, 2)
  clock.message(2_200, 1, false)
  clock.tick(1 / 60)
  assert.ok(clock.time > 2)
})

test('PA-41: se il gioco va a mezza velocità anche la vista ci va, senza scatti', () => {
  const clock = new ViewClock()
  clock.start(0, 0.5, false)
  const seen = play(clock, 8, (step) => ({ now: step * 50, pace: 0.5 })).slice(120)
  const steps = seen.slice(1).map((time, i) => (time - seen[i]) * 60)
  assert.ok(Math.min(...steps) > 0.35 && Math.max(...steps) < 0.65, `da ${Math.min(...steps)} a ${Math.max(...steps)}`)
})
