// Mille partite a caso di acquisti, spostamenti e vendite. Le stesse mosse le rifà un quaderno scritto a mano (by-hand.ts), e dopo ogni
// partita si controlla che i soldi tornino al centesimo e che la partita riaperta sia identica, anche andando avanti.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, check, fingerprint, pack, unpack } from '../../src/rules'
import { RandomGame } from './random-game'

const GAMES = 1_000, MOVES = 40

test('CO-54, CO-56, CO-65, CO-70, CO-72, CO-124, ME-102: mille partite a caso danno le stesse risposte del quaderno, e i soldi tornano al centesimo', (context) => {
  const all: Record<string, number> = {}
  for (let seed = 1; seed <= GAMES; seed++) {
    const game = new RandomGame(seed)
    game.play(MOVES)
    const { state } = game, { start, balance, rows } = state.money
    assert.deepEqual(check(state), [], `seme ${seed}`)
    assert.equal(rows.reduce((sum, { amount }) => sum + amount, start), balance, `seme ${seed}: le righe del registro portano al saldo`)
    const again = unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)
    assert.deepEqual(again, state, `seme ${seed}: riaperta è la stessa partita, voce per voce`)
    for (const one of [state, again]) advance(one, one.now + 600_000)
    assert.equal(fingerprint(again), fingerprint(state), `seme ${seed}: dieci ore dopo sono ancora uguali`)
    for (const [what, times] of Object.entries(game.tally)) all[what] = (all[what] ?? 0) + times
  }
  context.diagnostic(JSON.stringify(all))
  // è successo di tutto: ogni risposta che nella fase 1 si può leggere, tante volte
  for (const what of ['compra', 'sposta', 'vendi', 'mette', 'venduto pieno', 'arrivi', 'riaperta', 'place.notYours', 'place.wrongRoom', 'place.taken', 'place.doorBlocked',
    'place.noFront', 'place.closesWay', 'money.short', 'cost.changed', 'sell.onTheWay', 'sell.noRoom', 'gone', 'impossible', 'assegna', 'notReady', 'shelf.wrongShape',
    'shelf.needs', 'shelf.only']) assert.ok(all[what] > 50, `${what}: ${all[what]}`)
})
