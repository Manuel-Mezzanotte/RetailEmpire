// Il quaderno scritto a mano (by-hand.ts) accanto alle regole vere: poche partite a caso a ogni consegna. Le mille intere stanno in
// thousand-games.random.ts, e ogni casella del lotto in every-cell.random.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { check } from '../../src/rules'
import { RandomGame } from './random-game'

test('CO-54, CO-56, CO-65, CO-70, CO-72, CO-124: trenta partite a caso danno le stesse risposte del quaderno', () => {
  const seen = new Set<string>()
  // le mille cominciano da 1: queste sono altre
  for (let seed = 5_001; seed <= 5_030; seed++) {
    const game = new RandomGame(seed)
    game.play(40)
    assert.deepEqual(check(game.state), [], `seme ${seed}`)
    for (const what of Object.keys(game.tally)) seen.add(what)
  }
  // chiudere una via a caso è raro, una volta ogni cento partite: nelle caselle provate una per una succede a centinaia
  for (const what of ['compra', 'sposta', 'vendi', 'venduto pieno', 'arrivi', 'riaperta', 'assegna', 'notReady', 'place.noFront', 'money.short', 'sell.noRoom']) assert.ok(seen.has(what), `non è mai successo: ${what}`)
})
