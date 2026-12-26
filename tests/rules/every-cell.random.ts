// Ogni arredo in ogni casella del lotto e lì attorno, girato in ogni verso: la sagoma deve essere verde o rossa, e con lo stesso motivo, per le
// regole e per il quaderno scritto a mano (by-hand.ts). Nel lotto vuoto, in uno con una fila che chiude la sala, in uno pieno.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { State } from '../../src/rules'
import { checkPlacement } from '../../src/rules/placement'
import { planOf } from '../../src/rules/plan/plan'
import { lot, type Facing, type Id } from '../../src/shared/basics'
import { MODELS, Notebook, type Spot } from './by-hand'
import { E, N, S, W, put, type Piece } from './placing'
import { newShop } from './shop'

/** Le regole e il quaderno con gli stessi arredi, a punti diversi della loro strada: una sagoma e un pacco contano come un arredo montato (CO-49). */
function both(pieces: readonly Piece[]): { state: State; book: Notebook } {
  const state = newShop(), book = new Notebook(100_000_000)
  pieces.forEach((piece, at) => {
    const [model, col, row, facing] = piece, stage = (['ghost', 'parcel', 'ready'] as const)[at % 3]
    book.buy(put(state, piece, stage), model, [col, row, facing]).stage = stage
  })
  return { state, book }
}

/** Prova un arredo dappertutto. Con `moving` è uno che c'è già, e si guarda dove può andare. */
function sweep({ state, book }: ReturnType<typeof both>, model: string, balance: number, tally: Record<string, number>, moving?: Id): void {
  const plan = planOf(state)
  book.balance = balance
  for (let col = -1; col <= 26; col++) for (let row = -1; row <= 21; row++) for (const facing of [N, E, S, W] as const) {
    const spot: Spot = [col, row, facing as Facing]
    const said = checkPlacement(plan, moving === undefined ? { model } : { model, moving }, { ...lot(col, row), facing }, balance)
    // tutta la frase, non solo il codice: anche il primo arredo che si nomina e quanti altri
    assert.deepEqual(said, book.why(model, spot, moving), `${model} in ${spot.join(' ')}${moving === undefined ? '' : `, spostando ${moving}`}`)
    const what = said?.code ?? 'verde'
    tally[what] = (tally[what] ?? 0) + 1
  }
}
function everywhere(context: TestContext, pieces: readonly Piece[], balance: number): Record<string, number> {
  const shop = both(pieces), tally: Record<string, number> = {}
  for (const model of Object.keys(MODELS)) sweep(shop, model, balance, tally)
  for (const { id, model } of shop.book.pieces.slice()) sweep(shop, model, balance, tally, id)
  context.diagnostic(JSON.stringify(tally))
  return tally
}
const shelves = (row: number, from: number, to: number, facing: Facing): Piece[] => Array.from({ length: to - from + 1 }, (_, i) => ['wall-shelf-small', from + i, row, facing])

test('CO-54: nel lotto vuoto, ogni arredo in ogni casella e in ogni verso', (context) => {
  const { verde, ...others } = everywhere(context, [], 150_000)
  assert.ok(verde > 1_000)
  assert.deepEqual(Object.keys(others).sort(), ['place.doorBlocked', 'place.noFront', 'place.notYours', 'place.wrongRoom'])
})
test('CO-54: con i soldi per uno scaffale e basta, in ogni casella verde si legge quanto manca, e in quelle rosse il loro motivo (SO-14)', (context) => {
  assert.ok(everywhere(context, [['wall-shelf-small', 2, 2, S]], 15_000)['money.short'] > 1_000)
})
test('CO-54 e CO-E4: con undici scaffali che lasciano un varco solo, ogni altro arredo in ogni casella, e ognuno di loro spostato dappertutto', (context) => {
  const tally = everywhere(context, [['checkout-compact', 9, 9, E], ...shelves(6, 2, 12, S)], 5_000_000)
  assert.ok(tally['place.closesWay'] > 10 && tally['place.taken'] > 100, JSON.stringify(tally))
})
test('CO-54 e CO-E7: nella pianta piena, senza l’ortofrutta che arriva dopo, ogni arredo in ogni casella, e ognuno dei suoi spostato dappertutto', (context) => {
  const tally = everywhere(context, [
    ['checkout-compact', 9, 9, E], ['checkout-compact', 9, 7, E], ...shelves(2, 2, 7, S), ['fridge-double-door', 8, 2, S], ['fridge-double-door', 10, 2, S],
    ...[4, 5, 6, 7, 8, 9, 10].map((row): Piece => ['wall-shelf-small', 2, row, E]), ['gondola-small', 4, 5, N], ['gondola-small', 6, 5, N],
    ...[16, 17, 18, 19, 20].map((col): Piece => ['storage-rack-small', col, 2, S]),
  ], 5_000_000)
  assert.ok(tally.verde > 100 && tally['place.closesWay'] > 10, JSON.stringify(tally))
})
test('CO-54 e CO-E14: con l’angolo chiuso dietro sei scaffali, ogni arredo in ogni casella, e ognuno di loro spostato dappertutto', (context) => {
  everywhere(context, [...shelves(8, 2, 4, N), ['wall-shelf-small', 5, 9, E], ['wall-shelf-small', 5, 10, E], ['wall-shelf-small', 5, 11, E]], 5_000_000)
})
