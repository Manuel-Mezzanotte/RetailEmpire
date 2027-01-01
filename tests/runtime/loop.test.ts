import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { Loop } from '../../src/runtime/loop'

/** Il giro con un orologio finto: `after` fa passare del tempo vero, e il segnale arriva ogni 100 millesimi come nel browser. */
function fakeLoop() {
  const beats: { steps: number; pace: number }[] = []
  let now = 5_000
  const loop = new Loop((steps, pace) => { beats.push({ steps, pace }) }, () => now)
  return {
    loop, beats,
    steps: () => beats.reduce((sum, { steps }) => sum + steps, 0),
    /** Tanti segnali, ognuno dopo `each` millesimi veri. */
    ticks(count: number, each = 100) { for (let i = 0; i < count; i++) { now += each; mock.timers.tick(100) } },
    /** Il computer è rimasto fermo: il tempo passa e i segnali no. */
    freeze(ms: number) { now += ms },
  }
}
const withTimers = (run: () => void) => () => { mock.timers.enable({ apis: ['setInterval'] }); try { run() } finally { mock.timers.reset() } }

test('PA-40: un secondo vero sono dieci passi, cioè un minuto di gioco', withTimers(() => {
  const { loop, beats, ticks } = fakeLoop()
  loop.run(true)
  ticks(100)
  assert.equal(beats.length, 100)
  assert.ok(beats.every(({ steps, pace }) => steps === 1 && pace === 1))
}))

test('PA-40: i segnali del browser arrivano un po’ prima o un po’ dopo, ma i passi sono sempre dieci al secondo', withTimers(() => {
  const { loop, steps, ticks, beats } = fakeLoop()
  loop.run(true)
  for (let i = 0; i < 100; i++) ticks(1, i % 2 === 0 ? 96 : 104)
  assert.equal(steps(), 100)
  assert.ok(beats.every(({ steps: each, pace }) => each === 1 && pace === 1), 'uno per segnale: chi arriva un attimo prima non si salta')
  // un segnale in ritardo di un passo intero si recupera subito
  ticks(1, 250)
  ticks(1, 50)
  assert.equal(steps(), 103)
}))

test('PA-41: se il computer è lento si recuperano al massimo cinque passi alla volta, e il ritmo lo dice', withTimers(() => {
  const { loop, beats, ticks } = fakeLoop()
  loop.run(true)
  ticks(10)
  // ogni giro dura un secondo vero, e ne fa metà: il negozio va a metà velocità
  ticks(20, 1_000)
  assert.ok(beats.slice(10).every(({ steps }) => steps === 5))
  assert.equal(beats.at(-1)?.pace, 0.5)
  // tornato svelto, il ritmo torna 1 entro un secondo, senza correre per recuperare
  ticks(12)
  assert.deepEqual(beats.at(-1), { steps: 1, pace: 1 })
  assert.ok(beats.slice(-11).every(({ steps }) => steps === 1))
}))

test('PA-46: da fermi il tempo non si conta, e ripartendo non si recupera niente', withTimers(() => {
  const { loop, steps, ticks, freeze, beats } = fakeLoop()
  loop.run(true)
  ticks(10)
  loop.run(false)
  ticks(600)
  freeze(3_600_000)
  assert.equal(steps(), 10)
  loop.run(true)
  ticks(1)
  assert.deepEqual([steps(), beats.at(-1)], [11, { steps: 1, pace: 1 }])
}))

test('detto due volte non cambia niente', withTimers(() => {
  const { loop, steps, ticks } = fakeLoop()
  loop.run(true)
  loop.run(true)
  ticks(1)
  assert.equal(steps(), 1, 'un orologio solo')
  loop.run(false)
  loop.run(false)
  ticks(5)
  assert.equal(steps(), 1)
}))

// con l'orologio vero: quello finto di Node non sa fermare un segnale mentre lo sta dando
test('ci si può fermare durante un passo, come quando le regole si rompono', async () => {
  let now = 0, steps = 0
  const loop: Loop = new Loop((more) => { steps += more; if (steps >= 2) loop.run(false) }, () => (now += 100))
  loop.run(true)
  await setTimeout(450)
  loop.run(false)
  assert.equal(steps, 2)
})
