// Mille partite a caso con la merce: ordini, consegne, cartellini, tutti i lavori del proprietario interrotti a metà, clienti che comprano,
// arredi presi, spostati e venduti intanto. Le stesse mosse le rifà il quaderno scritto a mano dai capitoli (by-hand-work.ts). Ogni partita
// si chiude e si riapre una decina di volte, dove capita, e alla fine è identica a quella rimasta sempre aperta. Una su quattro passa la
// mezzanotte.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GoodsGame } from './goods-game'

const GAMES = 1_000, MOVES = 40

test('ME-01, ME-02, ME-06, ME-07, ME-33, ME-35, ME-36, ME-40, ME-46, ME-50, ME-51, ME-54, ME-56, ME-57, ME-58, ME-63, ME-65, ME-66: mille partite di merce a caso sono quelle del quaderno, pezzo per pezzo', (context) => {
  const all: Record<string, number> = {}
  for (let seed = 1; seed <= GAMES; seed++) {
    const game = new GoodsGame(seed, { customers: true, late: seed % 4 === 0 })
    game.play(MOVES)
    game.end()
    for (const [what, times] of Object.entries(game.tally)) all[what] = (all[what] ?? 0) + times
  }
  context.diagnostic(JSON.stringify(all))
  // è successo di tutto: ogni lavoro cominciato tante volte, ogni risposta che si può leggere, e ogni momento scomodo per chiudere
  for (const [what, least] of Object.entries({
    restock: 500, restockProduct: 200, takeBack: 200, store: 80, putBack: 200, build: 100, ordina: 1_000, consegne: 1_000, comprati: 500, 'sul camion': 10,
    'restock.full': 20, 'restock.nothing': 500, 'takeBack.noRoom': 50, 'rack.needed': 200, 'takeBack.nothing': 100, 'store.nothing': 100, 'putBack.nothing': 500, notReady: 100, impossible: 500,
    'order.noRoom': 1_000, 'cost.changed': 10, 'sell.neededAt': 20, 'sell.noRoom': 100, 'sell.onTheWay': 30, 'shelf.neededAt': 20, 'shelf.wrongShape': 10, 'shelf.needs': 10, 'shelf.only': 5,
    'riaperta con la merce in mano': 300, 'riaperta a metà di un passo': 500, 'riaperta a metà di un gesto': 100, 'riaperta mentre monta': 20, 'riaperta con un montaggio a metà': 20,
  })) assert.ok(all[what] >= least, `${what}: ${all[what]}`)
})
