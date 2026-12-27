// Il salto da partite a caso, in cui il proprietario compra, ordina, monta e porta merce: dopo, la partita è quella di chi ha aspettato, e ciò che
// si leggeva prima di saltare è ciò che è successo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, fingerprint, pack, readPage, skippingTo, unpack, type State } from '../../src/rules'
import type { OpeningPage } from '../../src/shared/pages/opening'
import type { SkippedPage } from '../../src/shared/pages/skipped'
import { GoodsGame } from './goods-game'

const GAMES = 20, MOVES = 60
const copyOf = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))))
const parcels = (state: State): number => state.furniture.filter(({ state: stage }) => stage === 'parcel').length

test('PA-79, PA-80, PA-82, PA-83: da un momento qualsiasi il salto dà la partita di chi ha aspettato, e l’anteprima dice il vero', (context) => {
  const seen: Record<string, number> = { salti: 0, colli: 0, arredi: 0, montati: 0, 'a metà di un lavoro': 0 }
  for (let seed = 1; seed <= GAMES; seed++) {
    const game = new GoodsGame(seed, { late: seed % 4 === 0 })
    for (let move = 0; move < MOVES; move++) {
      game.play(1)
      if (game.roll(12) > 0) continue
      const { skips } = readPage(game.state, { page: 'opening' }) as OpeningPage
      for (const { before, at, crates, parcels: arriving, toBuild } of skips.filter(({ passed }) => !passed)) {
        const jumped = copyOf(game.state), waited = copyOf(game.state), where = `partita ${seed}, mossa ${move}, ${before} minuti prima`
        assert.deepEqual(apply(jumped, { do: 'time.skip', before }), { ok: true }, where)
        assert.equal(skippingTo(jumped), at)
        advance(jumped, at)
        advance(waited, at)
        assert.equal(fingerprint(jumped), fingerprint(waited), where)
        assert.deepEqual(check(jumped), [], where)
        const { goods, parcels: arrived, built } = readPage(jumped, { page: 'skipped' }) as SkippedPage
        assert.deepEqual([crates, arriving, toBuild], [goods.reduce((sum, one) => sum + one.crates, 0), arrived.length, parcels(jumped)], where)
        seen.salti += 1
        seen.colli += crates
        seen.arredi += arriving
        seen.montati += built.length
        if (game.state.tasks.length > 0) seen['a metà di un lavoro'] += 1
      }
    }
  }
  context.diagnostic(JSON.stringify(seen))
  for (const [what, times] of Object.entries(seen)) assert.ok(times >= 15, `${what}: ${times}`)
})
