// Il quaderno della merce, in fretta: trenta partite a caso, guardate a ogni decimo di minuto. Le mille partite, e il proprietario
// interrotto a ogni minuto, sono in thousand-goods-games.random.ts e interrupted.random.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GoodsGame } from './goods-game'

test('ME-04, ME-06, ME-07, ME-36, ME-46, ME-51, ME-54, ME-57, ME-58, ME-63, ME-65, ME-66: trenta partite di merce a caso sono quelle del quaderno, passo per passo', () => {
  const all: Record<string, number> = {}
  for (let seed = 5_001; seed <= 5_030; seed++) {
    const game = new GoodsGame(seed, { customers: true, every: 100, late: seed % 5 === 0 })
    game.play(25)
    game.end()
    for (const [what, times] of Object.entries(game.tally)) all[what] = (all[what] ?? 0) + times
  }
  for (const what of ['restock', 'restockProduct', 'takeBack', 'store', 'putBack', 'build', 'consegne', 'comprati', 'vendi', 'riaperta con la merce in mano']) assert.ok(all[what] > 0, `${what}: ${all[what]}`)
})
