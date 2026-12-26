// Una bottega in cui ogni lavoro del proprietario ha qualcosa da fare, e ogni lavoro si può interrompere a ogni minuto. Le mosse le fanno
// le regole e il quaderno (two-games.ts).
import assert from 'node:assert/strict'
import type { Id } from '../../src/shared/basics'
import type { OwnerWork } from '../../src/shared/commands'
import type { Spot } from './by-hand'
import { TwoGames, type Load } from './two-games'

/** Una bottega in cui ogni lavoro ha qualcosa da fare: i suoi arredi, e la partita. */
export function shop() {
  const game = new TwoGames('bottega')
  // la merce ordinata adesso resta allo scarico, perché un magazzino non c'è ancora
  game.order([{ product: 'rice', crates: 2 }, { product: 'fresh-milk', crates: 1 }, { product: 'paper-bags', crates: 1 }])
  game.pass(120_000, () => 60_000)
  const put = (model: string, spot: Spot, ...load: Load): Id => { const id = game.stock(model, spot, load); assert.ok(id, `${model} non ci sta`); return id }
  const wall = put('wall-shelf-large', [2, 4, 1], { product: 'spaghetti', units: 11 })
  const gondola = put('gondola-small', [6, 5, 0], { product: 'rice', units: 0 }, { product: 'couscous', units: 9 })
  const other = put('wall-shelf-large', [2, 8, 1], { product: 'spaghetti', units: 70 })
  const milk = { product: 'fresh-milk', units: 3 }, yogurt = { product: 'yogurt', units: 5 }
  const fridge = put('fridge-single-door', [9, 7, 2], milk, { ...milk, units: 0 }, yogurt, { product: 'butter', units: 20 }, { ...yogurt, units: 0 })
  const till = put('checkout-compact', [9, 11, 1], { product: 'paper-bags', units: 120 })
  const rack = put('storage-rack-small', [16, 2, 2], { product: 'spaghetti', units: 50 }, { product: 'sugar', units: 40 })
  const cold = put('cold-storage-rack', [19, 2, 2], { product: 'fresh-milk', units: 30 }, { product: 'yogurt', units: 6 })
  // il secondo ripiano della gondola passa allo zucchero, con il couscous ancora sopra (ME-50)
  game.label(gondola, [2], 'sugar')
  // fra cento minuti un pacco da montare c'è già, e una consegna arriva mentre lavora
  assert.equal(game.buy('wall-shelf-small', [12, 3, 3]), null)
  const parcel = game.book.pieces.at(-1)!.id
  assert.equal(game.order([{ product: 'yogurt', crates: 2 }, { product: 'spaghetti', crates: 1 }]), null)
  game.pass(106_000, () => 60_000)
  return { game, wall, gondola, other, fridge, till, rack, cold, parcel }
}
export type Shop = ReturnType<typeof shop>
export type Move = (game: TwoGames) => unknown

export const worksIn = ({ wall, gondola, fridge, till, parcel }: Shop): Readonly<Record<string, OwnerWork>> => ({
  'riempie lo scaffale': { kind: 'restock', furniture: wall, shelves: [1] },
  'riempie la gondola, che ha ancora merce vecchia': { kind: 'restock', furniture: gondola, shelves: [1, 2] },
  'riempie il frigo': { kind: 'restock', furniture: fridge, shelves: [1, 2, 3, 4, 5] },
  'porta le buste alla cassa': { kind: 'restock', furniture: till, shelves: [1] },
  'riempie tutti gli spaghetti': { kind: 'restockProduct', product: 'spaghetti' },
  'svuota lo scaffale': { kind: 'takeBack', furniture: wall, shelves: [1] },
  'svuota il frigo': { kind: 'takeBack', furniture: fridge, shelves: [1, 3, 4] },
  'porta in magazzino': { kind: 'store' },
  'monta il pacco': { kind: 'build', furniture: parcel },
})

/** Fa un lavoro e a ogni minuto, su una copia, prova ognuna di queste mosse; poi va avanti finché ha finito. Dice quante volte. */
export function everyMinute(doing: string, moves: (shop: Shop) => Readonly<Record<string, Move>>): { readonly times: number; readonly inHand: number } {
  const start = shop(), { game } = start, all = moves(start)
  assert.equal(game.work(worksIn(start)[doing]), null, `${doing}: si può`)
  let times = 0, inHand = 0
  for (let minute = 0; game.book.job !== null; minute++) {
    assert.ok(minute < 400, `${doing}: non finisce mai`)
    for (const [what, move] of Object.entries(all)) {
      const copy = new TwoGames(`${doing}; al minuto ${minute} ${what}`, game)
      if (copy.book.hands.length > 0) inHand++
      move(copy)
      copy.finish()
      times++
    }
    game.pass(1_000)
  }
  return { times, inHand }
}
