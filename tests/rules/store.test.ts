// «Porta in magazzino» e «Rimetti a posto» (docs/progetto/3-merce.md, ME-46 e ME-65).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getFurniture, getGoods, holds } from '../../src/catalog'
import { advance, apply, fingerprint, pack, unpack, type State } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import { giveTask } from '../../src/rules/tasks/tasks'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { Command } from '../../src/shared/commands'
import { assign, doNow, helper, inHand, label, restock, standAt, story, whole, work } from './errands'
import { N, S, W, put, shopWith, type Piece } from './placing'
import { must, newShop, order, pass, sound } from './shop'
import { atDock, onShelves, onTheWay, toDock, toShelf } from './stock'

const STORE = work({ kind: 'store' }), PUT_BACK = work({ kind: 'putBack' }), STOP: Command = { do: 'owner.stop' }
const SHELF = 'wall-shelf-small', RACK = 'storage-rack-small', COLD = 'cold-storage-rack'
const NEEDS_COLD = { code: 'rack.needed', product: 'fresh-milk', keeps: 'cold' }, NEEDS_RACK = { code: 'rack.needed', product: 'rice', keeps: 'normal' }
type Pile = readonly [product: CatalogId, units: number]

/** Un negozio con questi arredi e questi colli allo scarico, dal primo posto. Il proprietario è lì accanto. */
function shop(crates: readonly (Pile | null)[], ...pieces: readonly Piece[]): { readonly state: State; readonly ids: readonly Id[] } {
  const state = shopWith(...pieces)
  crates.forEach((crate, index) => { if (crate) toDock(state, index, ...crate) })
  standAt(state, 16, 9)
  return { state, ids: state.furniture.slice(-pieces.length).map(({ id }) => id) }
}
/** Riempie fino in fondo i due moduli di uno scaffale. */
const fill = (state: State, rack: Id, model: string, product: CatalogId): void => { for (const shelf of [1, 2]) toShelf(state, rack, shelf, product, holds(getFurniture(model), getGoods(product))) }
/** Solo i gesti e i posti, senza ore né caselle. */
const gestures = (lines: readonly string[]): readonly string[] => lines.map((line) => line.split(' | ').slice(2).join(' '))
/** Va avanti finché ha in mano dei pezzi, tanti almeno. */
function until(state: State, units: number): void {
  while (ownerOf(state).goods.reduce((sum, stack) => sum + stack.units, 0) < units) advance(state, state.now + 100)
  sound(state)
}

test('ME-46: i colli restano allo scarico finché una persona non li porta dentro; ne porta due per viaggio, dal primo posto, e ciò che lì non va resta dov’è', () => {
  const state = newShop(), rack = put(state, [RACK, 15, 2, S], 'parcel')
  const crates: readonly (Pile | null)[] = [['fresh-milk', 24], ['rice', 10], ['penne', 24], null, ['penne', 7], ['rice', 10]]
  crates.forEach((crate, index) => { if (crate) toDock(state, index, ...crate) })
  whole(state, work({ kind: 'build', furniture: rack }))
  pass(state, 30)
  assert.deepEqual([atDock(state), onShelves(state, rack)], [crates, [null, null]], 'adesso il posto c’è, ma da soli non si muovono')
  // il latte vuole il freddo: si comincia dal riso. Le penne si prendono prima dal posto che ne ha meno, e così si libera (ME-56)
  assert.deepEqual(whole(state, STORE), [
    '3.2 | 18,8 | take | d1 10', '7 | 18,11 | take | d4 7', '9.6 | 20,9 | take | d2 17', '15 | 15,3 | put | 1.2 10', '16 | 15,3 | put | 1.1 24',
    '20.6 | 19,8 | take | d2 7', '22.8 | 20,10 | take | d5 10', '28.6 | 15,3 | put | 1.1 7', '29.6 | 15,3 | put | 1.2 10', '30.6 | 15,3 | fine',
  ])
  assert.deepEqual([atDock(state), onShelves(state, rack)], [[['fresh-milk', 24], null, null, null, null, null], [['penne', 31], ['rice', 20]]])
  assert.deepEqual(order(state, STORE), { ok: false, why: NEEDS_COLD }, 'di posto ce n’è, ma non per il latte')
})

test('se c’è posto solo per una parte entra quella, dal collo con meno pezzi; se serve si divide fra due moduli (ME-41, ME-56)', () => {
  const { state, ids: [rack] } = shop([['penne', 24], null, null, ['penne', 7]], [RACK, 15, 2, S])
  toShelf(state, rack, 1, 'spaghetti', 100)
  toShelf(state, rack, 2, 'penne', 90)
  assert.deepEqual(gestures(whole(state, STORE)), ['take d3 7', 'take d0 3', 'put 1.2 10', 'fine'])
  assert.deepEqual(atDock(state).slice(0, 4), [['penne', 21], null, null, null])
  assert.deepEqual(order(state, STORE), { ok: false, why: { code: 'takeBack.noRoom', units: 21 } })
  // prima il modulo che ne ha già, poi quello vuoto (ME-40)
  const { state: two, ids: [full] } = shop([['penne', 24]], [RACK, 15, 2, S], [RACK, 17, 2, S])
  toShelf(two, full, 1, 'penne', 90)
  toShelf(two, full, 2, 'rice', 100)
  assert.deepEqual(whole(two, STORE), ['0 | 16,9 | take | d0 24', '3.8 | 15,3 | put | 1.1 10', '5.6 | 17,3 | put | 2.2 14', '6.6 | 17,3 | fine'])
})

test('il posto della merce in viaggio è già occupato: entra solo ciò che ci sta comunque (ME-33)', () => {
  const { state, ids: [rack] } = shop([['rice', 10], ['spaghetti', 20]], [RACK, 15, 2, S])
  toShelf(state, rack, 1, 'salt', 5)
  // l'altro modulo lo prendono gli spaghetti che arrivano: altri spaghetti ci stanno, il riso no
  const { arrives } = onTheWay(state, 60, [['spaghetti', 40]])
  assert.deepEqual(gestures(whole(state, STORE)), ['take d1 20', 'put 1.2 20', 'fine'])
  assert.deepEqual(order(state, STORE), { ok: false, why: { code: 'takeBack.noRoom', units: 10 } })
  advance(state, arrives)
  assert.deepEqual([onShelves(state, rack), atDock(state).slice(0, 2)], [[['salt', 5], ['spaghetti', 60]], [['rice', 10], null]])
})

test('il posto allo scarico si libera quando il collo è nel suo modulo: solo allora scende ciò che aspetta sul camion (ME-07, ME-35)', () => {
  const { state, ids: [rack] } = shop(Array.from({ length: 6 }, () => ['rice', 10]), [RACK, 15, 2, S])
  label(state, rack, 'rice', 'salt')
  advance(state, onTheWay(state, 20, [['penne', 24]]).arrives)
  const aboard = () => state.deliveries.length
  must(state, STORE)
  until(state, 20)
  pass(state, 2)
  assert.deepEqual([inHand(state), aboard(), atDock(state).slice(0, 2)], [['10 rice d0', '10 rice d1'], 1, [null, null]], 'i due posti sono ancora suoi')
  while (inHand(state).length > 0) advance(state, state.now + 100)
  assert.deepEqual([aboard(), atDock(state)[0], onShelves(state, rack)[0]], [0, ['penne', 24], ['rice', 20]])
  story(state)
  assert.deepEqual([atDock(state), onShelves(state, rack)], [[['penne', 24], null, null, null, null, null], [['rice', 60], null]])
})

test('ciò che ha già in mano: se viene dallo scarico lo porta dentro, se no prima lo rimette a posto (ME-65)', () => {
  // stava rifornendo con un collo dello scarico: il posto che manca in sala non è un motivo per tornare indietro
  const { state } = shop([['penne', 24]], [SHELF, 2, 2, S], [RACK, 15, 2, S]), [shelf] = state.furniture.slice(-2).map(({ id }) => id)
  label(state, shelf, 'penne')
  must(state, restock(shelf, 1))
  until(state, 24)
  must(state, STOP)
  assert.deepEqual(gestures(whole(state, STORE)), ['put 2.2 24', 'fine'])
  // anche se allo scarico non c'è altro, e anche da fermo
  const { state: both, ids: [large, rack] } = shop([['penne', 5]], [SHELF, 2, 2, S], [RACK, 15, 2, S])
  label(both, large, 'penne')
  toShelf(both, rack, 1, 'penne', 40)
  must(both, restock(large, 1))
  until(both, 24)
  must(both, STOP)
  // diciannove erano già in quel modulo: con i cinque dello scarico si posano insieme
  assert.deepEqual([inHand(both), gestures(whole(both, STORE)), onShelves(both, rack)[0]], [['5 penne d0', '19 penne 2.1'], ['put 2.1 24', 'fine'], ['penne', 45]])
  // questi vengono solo dal modulo: tornano lì, e poi si comincia con lo scarico
  must(both, restock(large, 1))
  until(both, 24)
  toDock(both, 3, 'rice', 10)
  must(both, STOP)
  assert.deepEqual([inHand(both), gestures(whole(both, STORE))], [['24 penne 2.1'], ['put 2.1 24', 'take d3 10', 'put 2.2 10', 'fine']])
  // e questi da un ripiano che stava liberando (ME-50): il retro non è il loro posto
  const { state: old, ids: [freed] } = shop([null, ['rice', 10], ['penne', 24]], [SHELF, 2, 2, S], [RACK, 15, 2, S])
  toShelf(old, freed, 1, 'salt', 6)
  label(old, freed, 'penne')
  must(old, restock(freed, 1))
  until(old, 6)
  must(old, STOP)
  assert.deepEqual([inHand(old), gestures(whole(old, STORE)).slice(0, 2), onShelves(old, freed)], [['6 salt 1.1'], ['put 1.1 6', 'take d1 10'], [['salt', 6]]])
  // con un collo che non trova posto in mano, prima lo riposa e poi porta dentro gli altri
  const { state: cold, ids: [fridge] } = shop([['fresh-milk', 8], ['rice', 10]], ['fridge-single-door', 4, 2, S], [RACK, 15, 2, S])
  label(cold, fridge, 'fresh-milk')
  must(cold, restock(fridge, 1))
  until(cold, 8)
  must(cold, STOP)
  assert.deepEqual(gestures(whole(cold, STORE)), ['put d0 8', 'take d1 10', 'put 2.2 10', 'fine'])
})

test('ciò che un altro sta andando a prendere resta a lui; ciò che stava per prendere lui no (ME-06)', () => {
  const { state, ids: [shelf] } = shop([['penne', 24], ['penne', 24]], [SHELF, 2, 2, S], [RACK, 15, 2, S])
  label(state, shelf, 'penne')
  const { work: refill } = restock(shelf, 1) as Extract<Command, { do: 'owner.work' }>, other = helper(state, 12, 9)
  giveTask(state, other, refill)
  assert.deepEqual(state.tasks[0].trips[0].take, [{ place: { at: 'atDock', crate: 0 }, units: 24 }])
  must(state, STORE)
  assert.deepEqual(state.tasks[1].trips[0].take, [{ place: { at: 'atDock', crate: 1 }, units: 24 }])
  // cambiando idea prima di prenderlo, il collo che era suo è di nuovo di tutti
  const { state: alone, ids: [bare] } = shop([['penne', 24]], [SHELF, 2, 2, S], [RACK, 15, 2, S])
  label(alone, bare, 'penne')
  standAt(alone, 11, 9)
  must(alone, restock(bare, 1))
  pass(alone, 1)
  must(alone, STOP)
  assert.deepEqual([inHand(alone), gestures(whole(alone, STORE))], [[], ['take d0 24', 'put 2.2 24', 'fine']])
})

test('se intanto il modulo è cambiato porta il collo in un altro; se non ce n’è lo riporta allo scarico (ME-66)', () => {
  const { state, ids: [one, two] } = shop([['rice', 10]], [RACK, 15, 2, S], [RACK, 17, 2, S])
  must(state, STORE)
  until(state, 10)
  must(state, assign(one, [1, 2], 'salt'))
  assert.deepEqual(state.tasks[0].trips[0].put, [{ place: { at: 'inStockroom', furniture: two, shelf: 2 }, units: 10 }])
  must(state, { do: 'furniture.sell', furniture: two, value: 0 })
  assert.deepEqual(gestures(story(state)), ['put d0 10', 'fine'])
  assert.deepEqual([atDock(state)[0], inHand(state)], [['rice', 10], []])
})

test('perché non si può portare in magazzino: il primo motivo che vale, e il comando non cambia niente (ME-102)', () => {
  const why = (state: State): unknown => {
    const before = fingerprint(state), reply = order(state, STORE)
    assert.equal(fingerprint(state), before)
    return reply.ok ? null : reply.why
  }
  assert.deepEqual(why(shop([], [RACK, 15, 2, S]).state), { code: 'store.nothing' })
  // ciò che ha in mano e viene da un modulo non è roba dello scarico
  const { state: busy, ids: [shelf, rack] } = shop([], [SHELF, 2, 2, S], [RACK, 15, 2, S])
  label(busy, shelf, 'rice')
  toShelf(busy, rack, 1, 'rice', 10)
  must(busy, restock(shelf, 1))
  until(busy, 10)
  assert.deepEqual(why(busy), { code: 'store.nothing' })
  // il primo prodotto che nel retro non ha uno scaffale per lui dice quale serve (ME-45): senza scaffali, con quello sbagliato, con uno solo dei due
  const crates = [['rice', 10], ['fresh-milk', 6]] as const
  assert.deepEqual(why(shop(crates).state), NEEDS_RACK)
  assert.deepEqual(why(shop([['rice', 10]], [COLD, 15, 2, S]).state), NEEDS_RACK)
  const dry = shop(crates, [RACK, 15, 2, S])
  fill(dry.state, dry.ids[0], RACK, 'salt')
  assert.deepEqual(why(dry.state), NEEDS_COLD, 'lo scaffale del riso c’è, ed è pieno: quello del latte non c’è')
  // uno da montare, o in viaggio, non serve ancora a niente
  for (const state of ['parcel', 'ghost'] as const) {
    const { state: soon } = shop([['rice', 10]])
    put(soon, [RACK, 15, 2, S], state)
    assert.deepEqual(why(soon), NEEDS_RACK, state)
  }
  // ognuno ha il suo, e sono pieni: adesso manca il posto
  const full = shop(crates, [RACK, 15, 2, S], [COLD, 17, 2, S])
  fill(full.state, full.ids[0], RACK, 'salt')
  fill(full.state, full.ids[1], COLD, 'butter')
  assert.deepEqual(why(full.state), { code: 'takeBack.noRoom', units: 16 })
  // un modulo vuoto con il cartellino di un altro prodotto è già di qualcuno: lo scaffale c'è, il posto no (ME-40)
  const taken = shop([['rice', 10]], [RACK, 15, 2, S])
  label(taken.state, taken.ids[0], 'salt', 'salt')
  assert.deepEqual(why(taken.state), { code: 'takeBack.noRoom', units: 10 })
  // contano anche i pezzi che ha già in mano
  const { state: held, ids: [fridge, cold] } = shop([['fresh-milk', 8], ['fresh-milk', 24]], ['fridge-single-door', 4, 2, S], [COLD, 17, 2, S])
  fill(held, cold, COLD, 'butter')
  label(held, fridge, 'fresh-milk')
  must(held, restock(fridge, 1))
  until(held, 8)
  must(held, STOP)
  assert.deepEqual(why(held), { code: 'takeBack.noRoom', units: 32 })
  // chiuso in un angolo fra quattro arredi, allo scarico non ci arriva (PA-38): una posa vera non lo lascerebbe lì
  const { state: shut } = shop([['rice', 10]], [RACK, 15, 2, S], [SHELF, 13, 9, W], [SHELF, 12, 10, N], [SHELF, 13, 11, W], [SHELF, 12, 11, N])
  standAt(shut, 13, 10)
  assert.deepEqual(apply(shut, STORE), { ok: false, why: { code: 'walk.noWay' } })
})

test('ME-65: «Rimetti a posto» riporta ciò che ha in mano dove l’ha preso, e poi si ferma lì', () => {
  const { state, ids: [shelf, rack] } = shop([null, null, null, ['penne', 5]], [SHELF, 2, 2, S], [RACK, 16, 2, S])
  assert.deepEqual(order(state, PUT_BACK), { ok: false, why: { code: 'putBack.nothing' } })
  label(state, shelf, 'penne')
  toShelf(state, rack, 1, 'penne', 40)
  must(state, restock(shelf, 1))
  until(state, 24)
  assert.deepEqual(inHand(state), ['5 penne d3', '19 penne 2.1'])
  // basta il clic: il rifornimento finisce lì, e non ricomincia
  assert.deepEqual(gestures(whole(state, PUT_BACK)), ['put 2.1 19', 'put d3 5', 'fine'])
  pass(state, 60)
  assert.deepEqual([atDock(state)[3], onShelves(state, rack)[0], onShelves(state, shelf), state.tasks], [['penne', 5], ['penne', 40], [null], []])
  // lo stesso se si era fermato, e se la merce veniva da un ripiano che stava liberando (ME-50)
  toShelf(state, shelf, 1, 'rice', 12)
  label(state, shelf, 'penne')
  must(state, restock(shelf, 1))
  until(state, 10)
  must(state, STOP)
  assert.deepEqual([inHand(state), gestures(whole(state, PUT_BACK)), onShelves(state, shelf)], [['10 rice 1.1'], ['put 1.1 10', 'fine'], [['rice', 12]]])
})

test('se intanto il modulo da cui veniva è stato venduto, la merce torna dove è finito il resto (ME-07, ME-65)', () => {
  const { state, ids: [shelf, sold, other] } = shop([], [SHELF, 2, 2, S], [RACK, 15, 2, S], [RACK, 17, 2, S])
  label(state, shelf, 'penne')
  toShelf(state, sold, 1, 'penne', 40)
  must(state, restock(shelf, 1))
  until(state, 24)
  must(state, STOP)
  must(state, { do: 'furniture.sell', furniture: sold, value: 0 })
  assert.deepEqual([gestures(whole(state, PUT_BACK)), onShelves(state, other)], [['put 3.2 24', 'fine'], [null, ['penne', 40]]])
})

test('salvando a metà di tutti e due i lavori e riaprendo si continua uguale (PA-94, PA-95)', () => {
  const play = (stopEvery: number): string => {
    const { state: start, ids: [shelf] } = shop([['rice', 10], ['penne', 24], ['penne', 24]], [SHELF, 2, 2, S], [RACK, 15, 2, S])
    label(start, shelf, 'penne')
    let state = start
    const acts: Readonly<Record<number, Command>> = { 0: STORE, 60: restock(shelf, 1), 150: PUT_BACK, 260: restock(shelf, 1) }
    for (let step = 0; step < 800; step++) {
      if (acts[step]) must(state, acts[step])
      if (step === 60) doNow(state)
      advance(state, state.now + 100)
      if (stopEvery > 0 && step % stopEvery === 0) state = unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)
    }
    sound(state)
    assert.deepEqual([state.tasks, inHand(state), atDock(state).every((spot) => spot === null)], [[], [], true])
    return fingerprint(state)
  }
  const never = play(0)
  for (const every of [1, 7]) assert.equal(play(every), never, `riaperta ogni ${every} passi`)
})
