// Il salto da partite a caso, in cui il proprietario compra, ordina, monta e porta merce: dopo, la partita è quella di chi ha aspettato, e ciò che
// si leggeva prima di saltare è ciò che è successo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, fingerprint, pack, readPage, skippingTo, unpack, type State } from '../../src/rules'
import { stopWaiting } from '../../src/rules/hours/opening'
import { getById } from '../../src/rules/state'
import type { OpeningPage } from '../../src/shared/pages/opening'
import type { SkippedPage } from '../../src/shared/pages/skipped'
import { assign, restock, work } from './errands'
import { GoodsGame } from './goods-game'
import { E, S, put } from './placing'
import { dice } from './random-game'
import { must, newShop } from './shop'
import { toShelf } from './stock'

const GAMES = 60, MOVES = 60, DAY = 1_440_000
const copyOf = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))))
const parcels = (state: State): number => state.furniture.filter(({ state: stage }) => stage === 'parcel').length

test('PA-79, PA-80, PA-82, PA-83: da un momento qualsiasi il salto dà la partita di chi ha aspettato, e l’anteprima dice il vero', (context) => {
  const seen: Record<string, number> = { salti: 0, colli: 0, arredi: 0, montati: 0, 'a metà di un lavoro': 0, 'più lavori in lista': 0 }
  for (let seed = 1; seed <= GAMES; seed++) {
    const game = new GoodsGame(seed, { late: seed % 4 === 0 })
    for (let move = 0; move < MOVES; move++) {
      game.play(1)
      if (game.roll(12) > 0) continue
      // le partite a caso non hanno orari, e senza un'apertura non c'è niente a cui saltare: qui valgono quelli di una partita nuova
      const from = copyOf(game.state), { week, started } = newShop().shop
      Object.assign(from.shop, { week, started })
      const { skips, tasks } = readPage(from, { page: 'opening' }) as OpeningPage
      assert.equal(tasks, game.state.tasks.length)
      for (const { before, at, crates, parcels: arriving, toBuild } of skips.filter(({ passed }) => !passed)) {
        const jumped = copyOf(from), waited = copyOf(from), where = `partita ${seed}, mossa ${move}, ${before} minuti prima`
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
        if (game.state.tasks.length > 1) seen['più lavori in lista'] += 1
      }
    }
  }
  context.diagnostic(JSON.stringify(seen))
  for (const [what, times] of Object.entries(seen)) assert.ok(times >= 40, `${what}: ${times}`)
})

test('PA-76, PA-80, PA-127: chi salta mentre il negozio aspetta di aprire non lo trova mai aperto prima dell’ora d’arrivo', (context) => {
  const seen: Record<string, number> = { 'apre all’arrivo': 0, 'resta chiuso': 0, 'aspettando avrebbe aperto prima': 0, 'cassa montata nel salto': 0 }
  for (let seed = 1; seed <= 200; seed++) {
    const upTo = dice(seed), state = newShop({ seed }), where = `seme ${seed}`
    const old = put(state, ['checkout-compact', 9, 9, E]), rack = put(state, ['storage-rack-small', 15, 2, S]), shelf = put(state, ['wall-shelf-large', 4, 2, S])
    toShelf(state, old, 1, 'paper-bags', 100)
    toShelf(state, rack, 1, 'rice', 60)
    must(state, assign(shelf, [1], 'rice'))
    must(state, { do: 'shop.open' })
    must(state, { do: 'shop.close' })
    advance(state, 21 * 60_000)
    // la notte la cassa se ne va, e le sue buste tornano allo scarico. Al mattino ce n'è una nuova, pronta o ancora da montare
    must(state, { do: 'furniture.sell', furniture: old, value: 0 })
    const till = put(state, ['checkout-compact', 9, 9, E], upTo(3) === 0 ? 'parcel' : 'ready'), others = [6, 8].map((row) => put(state, ['wall-shelf-small', 2, row, E], 'parcel'))
    advance(state, DAY + (8 * 60 + upTo(11 * 60)) * 1_000 + upTo(1_000))
    assert.equal(state.shop.waiting, true, where)
    // i lavori in un ordine a caso; quelli che adesso non si possono dare li rifiuta il gioco
    const works = [restock(till, 1), work({ kind: 'build', furniture: till }), restock(shelf, 1), ...others.map((furniture) => work({ kind: 'build', furniture }))]
    while (works.length > 0) apply(state, works.splice(upTo(works.length), 1)[0])
    advance(state, state.now + upTo(4_000))
    if (state.shop.state !== 'closed') continue
    const { skips } = readPage(state, { page: 'opening' }) as OpeningPage, { before, at, toBuild } = skips[upTo(skips.length)]
    const jumped = copyOf(state), closed = copyOf(state), stays = copyOf(state)
    assert.deepEqual(apply(jumped, { do: 'time.skip', before }), { ok: true }, where)
    while (jumped.now < at) {
      if (jumped.now > state.now) assert.equal(jumped.shop.state, 'closed', `${where}: aperto a ${jumped.now}`)
      advance(jumped, Math.min(at, jumped.now + 1_000))
    }
    assert.deepEqual(check(jumped), [], where)
    stopWaiting(closed)
    advance(closed, at)
    assert.equal(fingerprint(jumped), fingerprint(closed), where)
    assert.equal(parcels(jumped), toBuild, where)
    seen[jumped.shop.state === 'open' ? 'apre all’arrivo' : 'resta chiuso'] += 1
    advance(stays, state.now + 3 * 60_000)
    if (stays.shop.state === 'open') seen['aspettando avrebbe aperto prima'] += 1
    if (getById(state.furniture, till, 'la cassa').state === 'parcel' && getById(jumped.furniture, till, 'la cassa').state === 'ready') seen['cassa montata nel salto'] += 1
  }
  context.diagnostic(JSON.stringify(seen))
  for (const [what, times] of Object.entries(seen)) assert.ok(times >= 15, `${what}: ${times}`)
})
