// Una partita che va avanti a lungo: ciò che in cinque minuti di prova non si vede, e dopo due ore sì.
import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { advance, apply, takeFrame } from '../../src/rules'
import { createClient, type RulesNews } from '../../src/runtime/client'
import { Loop } from '../../src/runtime/loop'
import { lot } from '../../src/shared/basics'
import type { FromRules } from '../../src/shared/envelopes'
import { newShop } from '../rules/shop'
import { go, openedRules, pause, SEVEN } from './node-rules'

test('formati, 4: in cinque ore di gioco i messaggi hanno tutti un numero in fila, e l’ora non torna mai indietro', () => {
  const { rules, order, say, take } = openedRules()
  order(pause(false))
  take()
  let step: number | null = null, now = SEVEN
  for (let i = 0; i < 3_000; i++) {
    if (i % 97 === 0) say({ kind: 'command', n: i, command: go(1 + (i % 20), 3) })
    if (i % 401 === 0) say({ kind: 'resync' })
    rules.run(1, 1)
    for (const message of take()) {
      if (message.kind === 'snapshot') assert.equal(message.snapshot.step, step)
      if (message.kind !== 'frame') continue
      assert.equal(message.frame.step, (step ?? message.frame.step - 1) + 1)
      assert.ok(message.frame.now >= now)
      step = message.frame.step
      now = message.frame.now
    }
  }
  assert.equal(now, SEVEN + 300_000)
})

test('i blocchi tornati indietro non si accumulano: se ne tengono da parte pochi, gli altri si buttano', () => {
  const { rules, order, say, take } = openedRules()
  order(pause(false))
  // cento blocchi segnati, come dopo cento messaggi letti in ritardo
  for (let i = 0; i < 100; i++) { const block = new ArrayBuffer(4_096); new Uint8Array(block).fill(255); say({ kind: 'spare', segments: block }) }
  take()
  for (let i = 0; i < 100; i++) rules.run(1, 1)
  const reused = take().filter((message) => message.kind === 'frame' && new Uint8Array(message.frame.segments).at(-1) === 255)
  assert.ok(reused.length >= 1 && reused.length <= 10, `ne ha tenuti ${reused.length}`)
})

test('PA-41, PA-46: il ritmo lento di prima della pausa non conta più quando si riparte', () => {
  mock.timers.enable({ apis: ['setInterval'] })
  try {
    const paces: number[] = []
    let now = 5_000
    const loop = new Loop((_, pace) => { paces.push(pace) }, () => now)
    const ticks = (count: number, each: number): void => { for (let i = 0; i < count; i++) { now += each; mock.timers.tick(100) } }
    loop.run(true)
    ticks(5, 1_000)
    assert.equal(paces.at(-1), 0.5)
    // una pausa cortissima, mentre il computer era ancora lento
    loop.run(false)
    loop.run(true)
    ticks(1, 100)
    assert.equal(paces.at(-1), 1)
  } finally { mock.timers.reset() }
})

test('se il processo si rompe dopo uno stato completo, il passo che si segnala è quello dello stato completo', () => {
  let hear: (message: FromRules) => void = () => {}, broken: (message: string) => void = () => {}
  const news: RulesNews[] = []
  createClient((one) => { news.push(one) }, (listen, fail) => { hear = listen; broken = fail; return { post: () => {}, close: () => {} } })
  const { rules, order, say, only, take } = openedRules()
  order(pause(false))
  take()
  for (let i = 0; i < 40; i++) rules.run(1, 1)
  take()
  say({ kind: 'resync' })
  const all = only('snapshot')
  hear(all)
  broken('si è spento')
  assert.ok(all.snapshot.step >= 40)
  assert.deepEqual(news.at(-1), { kind: 'stopped', code: 'process', step: all.snapshot.step, message: 'si è spento', moves: [] })
})

test('formati, 4: comprando e vendendo cento volte, i posti degli arredi si usano di nuovo', () => {
  const state = newShop(), slots = new Set<number>(), before = state.furniture.length
  state.money.start = state.money.balance = 100_000_000
  takeFrame(state)                                   // qui ci sono gli arredi di partenza
  for (let i = 0; i < 100; i++) {
    const bought = apply(state, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(5, 9), facing: 2 }, cost: 15_000 })
    assert.ok(bought.ok, JSON.stringify(bought))
    for (const change of takeFrame(state).changes) if (change.is === 'furniture' && change.now) slots.add(change.slot)
    // una sagoma in viaggio non si vende (CO-74): si aspetta il pacco
    while (state.furniture.at(-1)?.state === 'ghost') advance(state, state.now + 60_000)
    const { id } = state.furniture[state.furniture.length - 1]
    assert.deepEqual(apply(state, { do: 'furniture.sell', furniture: id, value: 4_500 }), { ok: true })
    takeFrame(state)
  }
  assert.equal(state.furniture.length, before)
  assert.ok(slots.size <= 2, `ha usato ${slots.size} posti per un arredo alla volta`)
})
