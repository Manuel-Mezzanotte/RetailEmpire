// Il salto nel processo delle regole (regole.md, 11): a pezzi, senza dire niente alla vista, e alla fine lo stato completo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { fingerprint, unpack } from '../../src/rules'
import { createClient, type RulesNews } from '../../src/runtime/client'
import { inPieces } from '../../src/runtime/loop'
import type { GameFile } from '../../src/runtime/process'
import type { FromRules } from '../../src/shared/envelopes'
import type { SkippedPage } from '../../src/shared/pages/skipped'
import { go, nodeRules, openedRules, PAGE, pause, SEVEN } from './node-rules'

const EIGHT = SEVEN + 60_000, skip = (before: 0 | 30 | 60 | 180) => ({ do: 'time.skip', before }) as const
const fileOf = (bytes: Uint8Array): GameFile => JSON.parse(new TextDecoder().decode(bytes)) as GameFile
/** Un pezzo di tanti minuti. */
const minutes = (many: number) => { let left = many; return () => --left <= 0 }
/** Di ogni busta, che cos'è e l'ora che porta. */
const told = (messages: readonly FromRules[]): unknown[] => messages.map((message) => (message.kind === 'skipping' ? [message.kind, (message.now - SEVEN) / 1_000, (message.until - SEVEN) / 1_000] : message.kind === 'page' ? [message.kind, message.key] : message.kind))

test('SC-137: la mossa risponde subito, poi a ogni pezzo si legge a che ora si è, e alla fine arrivano lo stato completo e le pagine', () => {
  const { rules, say, take, state } = openedRules()
  say({ kind: 'watch', key: 'riepilogo', page: { page: 'skipped' } })
  say({ kind: 'command', n: 1, command: go(2, 3) })
  take()
  say({ kind: 'command', n: 2, command: skip(0) })
  assert.deepEqual(told(take()), ['reply', ['skipping', 0, 60]])
  assert.equal(rules.skipping, true)
  rules.skip(minutes(20))
  rules.skip(minutes(25))
  assert.deepEqual([told(take()), state.now], [[['skipping', 20, 60], ['skipping', 45, 60]], SEVEN + 45_000])
  rules.skip(minutes(1_000))
  const [last, all, page, ...others] = take()
  assert.deepEqual([told([last, all, page]), others], [[['skipping', 60, 60], 'snapshot', ['page', 'riepilogo']], []])
  assert.ok(all.kind === 'snapshot' && page.kind === 'page')
  assert.deepEqual([all.snapshot.now, all.snapshot.paused, (page.page as SkippedPage).to], [EIGHT, true, EIGHT])
  assert.deepEqual(state.people.map(({ goal, from }) => [goal, from]), [[null, null]], 'il proprietario che camminava è arrivato')
  assert.equal(rules.skipping, false)
  // un pezzo in più non fa niente
  rules.skip(minutes(5))
  assert.deepEqual([take(), state.now], [[], EIGHT])
})

test('PA-80 e PA-84: a pezzi di qualsiasi misura il salto dà la partita di chi ha aspettato, e i messaggi dopo continuano con il loro numero', () => {
  const prints = [1, 7, 60].map((piece) => {
    const { rules, order, take, only, state } = openedRules()
    order(go(2, 3))
    order(pause(false))
    rules.run(3, 1)
    const { step } = take().filter((message) => message.kind === 'frame').at(-1)!.frame
    order(skip(0))
    while (rules.skipping) rules.skip(minutes(piece))
    const { snapshot } = only('snapshot')
    assert.equal(snapshot.step, step)
    assert.equal(rules.running, true, 'non era in pausa, e riparte da sola (PA-83)')
    rules.run(1, 1)
    assert.equal(only('frame').frame.step, step + 1)
    return fingerprint(state)
  })
  const { rules, order, state } = openedRules()
  order(go(2, 3))
  order(pause(false))
  while (state.now < EIGHT + 100) rules.run(1, 1)
  assert.deepEqual(prints, [1, 2, 3].map(() => fingerprint(state)))
})

test('PA-84: mentre il tempo corre il negozio non va avanti da solo, una mossa è rifiutata, e nascondere la pagina non lo ferma', () => {
  const { rules, order, say, take, only } = openedRules()
  order(pause(false))
  order(skip(0))
  assert.equal(rules.running, false, 'il tempo lo porta avanti il salto')
  assert.deepEqual(order(pause(true)), { ok: false, why: { code: 'impossible' } })
  say({ kind: 'visible', on: false })
  assert.deepEqual(told(take()), [], 'alla vista non si dice niente')
  assert.equal(rules.skipping, true)
  while (rules.skipping) rules.skip(minutes(10))
  assert.equal(only('snapshot').snapshot.paused, true, 'arrivato, il negozio è fermo perché nessuno lo guarda (PA-46)')
  say({ kind: 'visible', on: true })
  assert.equal(rules.running, true)
})

test('salvataggi, 5: una copia chiesta durante il salto aspetta la fine; quella di chi chiude la pagina no', () => {
  const { rules, order, say, take, only } = openedRules()
  order(skip(0))
  rules.skip(minutes(10))
  take()
  say({ kind: 'save', n: 5, page: PAGE })
  assert.deepEqual(take(), [])
  const sent: number[] = []
  rules.hear({ kind: 'saveTo', to: { postMessage: ({ summary }) => { sent.push(summary.now) } }, page: null })
  assert.deepEqual(sent, [SEVEN + 10_000])
  while (rules.skipping) rules.skip(minutes(10))
  const saved = only('saved')
  assert.deepEqual([saved.n, saved.summary.now, unpack(fileOf(saved.bytes)).now, fileOf(saved.bytes).page], [5, EIGHT, EIGHT, PAGE])
  // e dopo non ne arriva un'altra
  order(skip(0))
  while (rules.skipping) rules.skip(minutes(1_440))
  assert.equal(take().filter(({ kind }) => kind === 'saved').length, 0)
})

test('regole.md, 12: se una mezzanotte passa durante il salto i conti si rifanno lo stesso, e un conto che non torna ferma le regole', () => {
  const online = openedRules({ check: null })
  online.order(skip(0))
  while (online.rules.skipping) online.rules.skip(minutes(1_440))
  online.state.money.start += 1
  online.order(skip(180))
  online.take()
  while (online.rules.skipping) online.rules.skip(minutes(1_440))
  assert.deepEqual(online.take().filter(({ kind }) => kind === 'checkFailed'), [{ kind: 'checkFailed', code: 'SO-29', day: 1 }])

  const { rules, order, only, state } = openedRules()
  order(skip(0))
  state.money.start += 1
  rules.skip(minutes(5))
  const { code, moves } = only('stopped')
  assert.deepEqual([code, moves.map(({ command }) => command.do), rules.skipping, rules.running], ['SO-29', ['time.skip'], false, false])
})

test('regole.md, 11: un lavoro lungo va a pezzi di circa 50 millesimi di secondo, e fra due pezzi c’è posto per il resto', async () => {
  let now = 0, left = 10
  const pieces: number[] = [], between: string[] = []
  inPieces((enough) => {
    let steps = 0
    do { now += 20; steps++; left-- } while (left > 0 && !enough())
    pieces.push(steps)
    queueMicrotask(() => { between.push(`dopo ${pieces.length}`) })
    return left > 0
  }, () => now)
  assert.deepEqual(pieces, [], 'comincia dopo che si è risposto')
  // si aspetta che finisca, non un tempo: con il Mac carico fra un pezzo e l'altro può passarne quanto vuole. Il giro in più direbbe se ne parte un altro
  for (let turn = 0; left > 0 && turn < 500; turn++) await setTimeout(0)
  await setTimeout(0)
  assert.deepEqual([pieces, between], [[3, 3, 3, 1], ['dopo 1', 'dopo 2', 'dopo 3', 'dopo 4']])
})

test('PA-83: finito il salto, la pagina sa che c’è qualcosa da salvare, e chi aveva chiesto la copia la riceve', async () => {
  const node = nodeRules(), news: RulesNews[] = [], client = createClient((one) => news.push(one), node.openWire)
  await client.open({ start: { shop: 'Da Marta', symbol: 3, main: 24, second: 9, avatar: 1, difficulty: 'normal', seed: 1, game: 'prova-2' } })
  const before = client.changes()
  assert.deepEqual(await client.send(skip(0)), { ok: true })
  const copy = client.save(null)
  while (node.rules.skipping) node.rules.skip(minutes(15))
  assert.equal((await copy).summary.now, EIGHT)
  assert.ok(client.changes() > before)
  assert.deepEqual(news.map(({ kind }) => kind), ['skipping', 'skipping', 'skipping', 'skipping', 'skipping', 'snapshot'])
})
