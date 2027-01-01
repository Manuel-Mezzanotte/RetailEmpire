import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, fingerprint, type State } from '../../src/rules'
import { enter } from '../../src/rules/people/people'
import { gather, setWake, wakesOf, WakeQueue, type Wake } from '../../src/rules/time/wakes'
import { cellNumber } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { at, clock, go, newShop, order, sound } from './shop'

/** Una mattina di mosse: a che minuto dopo le 07:00, e quale. */
const MOVES: readonly (readonly [minute: number, command: Command])[] = [
  [0, go(2, 3)], [3, go(13, 11)], [3, { do: 'time.pause', on: true }], [3, go(17, 4)], [4.35, { do: 'time.pause', on: false }], [20, { do: 'owner.stop' }],
  [31.7, go(14, 18)], [45, go(16, 9)], [90, go(30, 5)], [700, go(5, 5)], [1_020, go(8, 8)], [1_021, { do: 'owner.stop' }], [1_100, go(1, 1)],
]
/** Rifà la mattina andando avanti di `step` alla volta. */
function replay(state: State, step: number, until = 1_500): State {
  const start = 7 * 60_000
  for (const [minute, command] of MOVES) {
    const at = start + Math.round(minute * 1_000)
    while (state.now < at) advance(state, Math.min(at, state.now + step))
    apply(state, command)
  }
  while (state.now < start + until * 1_000) advance(state, Math.min(start + until * 1_000, state.now + step))
  return state
}

test('PA-42: stesso seme e stesse mosse negli stessi minuti, stessa partita', () => {
  const [one, two] = [replay(newShop(), 100), replay(newShop(), 100)]
  sound(one)
  assert.equal(fingerprint(one), fingerprint(two))
  assert.notEqual(fingerprint(one), fingerprint(replay(newShop({ seed: 8 }), 100)))
})

test('il passo è solo un pacchetto: di 100 in 100, di minuto in minuto o tutto insieme è la stessa partita', () => {
  const expected = fingerprint(replay(newShop(), 100))
  for (const step of [100_000_000, 60_000, 1_000, 137, 7]) assert.equal(fingerprint(replay(newShop(), step)), expected, `a passi di ${step}`)
})

test('le sveglie suonano in ordine di istante, e a pari istante in ordine di numero', () => {
  const queue = new WakeQueue()
  const wake = (at: number, order: number): Wake => ({ at, order, bell: 'midnight', thing: { wake: at, order } })
  // in disordine apposta: 500 sveglie su 40 istanti
  const all = Array.from({ length: 500 }, (_, i) => wake((i * 7_919) % 40, (i * 263) % 500))
  for (const one of all) queue.push(one)
  const rung: Wake[] = []
  for (let one = queue.next(19); one; one = queue.next(19)) rung.push(one)
  assert.ok(rung.every(({ at }) => at <= 19), 'quelle dopo restano in coda')
  for (let one = queue.next(39); one; one = queue.next(39)) rung.push(one)
  assert.equal(rung.length, 500)
  assert.deepEqual(rung.map(({ at, order }) => [at, order]), all.map(({ at, order }) => [at, order]).sort((a, b) => a[0] - b[0] || a[1] - b[1]))
})

test('una sveglia nuova prende il posto della vecchia, che non suona più', () => {
  const state = newShop()
  const [owner] = state.people
  wakesOf(state)
  setWake(state, 'person', owner, state.now + 5_000)
  setWake(state, 'person', owner, state.now + 9_000)
  assert.deepEqual(wakesOf(state).pending().filter(({ bell }) => bell === 'person').map(({ at }) => at - state.now), [9_000])
  assert.throws(() => setWake(state, 'person', owner, state.now - 1), /già passato/)
})

test('una sveglia rimessa allo stesso istante suona al suo posto nuovo, come farebbe riaprendo la partita', () => {
  const state = newShop()
  const [one, two] = [4, 5].map((col) => enter(state, { kind: 'customer', look: col, wardrobe: 1, cell: cellNumber(at(col, 5)), facing: 0 }))
  const queue = wakesOf(state), then = state.now + 5_000
  for (const person of [one, two, one]) setWake(state, 'person', person, then)
  // la vecchia sveglia della prima è ancora in coda, davanti a quella della seconda
  const rung: number[] = []
  for (let wake = queue.next(then); wake; wake = queue.next(then)) if (wake.bell === 'person') { rung.push(wake.thing.id); wake.thing.wake = null }
  assert.deepEqual(rung, [two.id, one.id])
})

test('la coda si rifà uguale da ciò che è scritto sulle cose', () => {
  const state = replay(newShop(), 100, 1_101)
  const list = (queue: WakeQueue) => queue.pending().map(({ at, order, bell }) => [at, order, bell])
  assert.deepEqual(list(gather(state)), list(wakesOf(state)))
  assert.equal(list(gather(state)).length, 2, 'la mezzanotte e il proprietario che cammina')
})

test('PA-44: se l’istante è quello di adesso non suona niente, e gli ordini dati in pausa contano tutti insieme', () => {
  const state = newShop()
  order(state, go(2, 3))
  const before = fingerprint(state)
  for (let i = 0; i < 5; i++) advance(state, state.now)
  assert.equal(fingerprint(state), before)
  assert.throws(() => advance(state, state.now - 1), /non si va/)
  assert.throws(() => advance(state, state.now + 0.5), /non si va/)
})

test('a mezzanotte comincia un giorno nuovo, una volta sola', () => {
  const state = newShop()
  // 17 ore dalle 07:00 a mezzanotte
  advance(state, state.now + 17 * 60_000 - 1)
  assert.deepEqual([state.money.days.map(({ day }) => day), clock(state.now)], [[1], 'giorno 1, minuto 1439.999'])
  advance(state, state.now + 1)
  assert.deepEqual(state.money.days.map(({ day }) => day), [1, 2])
  advance(state, state.now + 3 * 24 * 60_000)
  assert.deepEqual(state.money.days.map(({ day }) => day), [1, 2, 3, 4, 5])
  sound(state)
})
