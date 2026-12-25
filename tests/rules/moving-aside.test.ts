// Chi sta dove arriva qualcosa si sposta, e tutti rifanno la strada: capitolo 2, «Le persone e le pose».
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, takeFrame, type State } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import type { PersonState } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { sendTo } from '../../src/rules/walk/walk'
import { cellNumber, lot } from '../../src/shared/basics'
import { ACTION, readSegments } from '../../src/shared/frame'
import { E, N, S, W, put, type Piece } from './placing'
import { go, inLot, must, newShop, order, pass, sound } from './shop'
import { Viewer } from './viewer'

const buy = (state: State, [model, col, row, facing]: Piece, cost: number) => must(state, { do: 'furniture.buy', model, place: { ...lot(col, row), facing }, cost })
const cellOf = ({ cell }: PersonState) => inLot(cell)
/** Il proprietario è già lì, fermo. */
function stand(state: State, col: number, row: number): PersonState {
  const owner = ownerOf(state)
  owner.cell = cellNumber(lot(col, row))
  sound(state)
  return owner
}
/** Un cliente fermo, che aspetta. Che cosa fa dopo non si sa ancora: le sue decisioni arrivano nel giro 3. */
function customer(state: State, col: number, row: number): PersonState {
  const person = enter(state, { kind: 'customer', look: 3, wardrobe: 1, cell: cellNumber(lot(col, row)), facing: 0 })
  setWake(state, 'person', person, state.now + 300_000)
  return person
}

test('CO-E14 e CO-124: chi resta chiuso in un angolo passa di là dagli scaffali, a nord, e non fuori dall’edificio', () => {
  const state = newShop(), corner: readonly Piece[] = [
    ['wall-shelf-small', 2, 8, N], ['wall-shelf-small', 3, 8, N], ['wall-shelf-small', 4, 8, N],
    ['wall-shelf-small', 5, 9, E], ['wall-shelf-small', 5, 10, E], ['wall-shelf-small', 5, 11, E],
  ]
  for (const piece of corner.slice(0, 5)) buy(state, piece, 15_000)
  must(state, go(3, 10))
  pass(state, 10)
  buy(state, corner[5], 15_000)
  pass(state, 59.9)
  assert.deepEqual(cellOf(ownerOf(state)), [3, 10], 'da (5, 11) si esce ancora: è una sagoma')
  pass(state, 0.1)
  assert.deepEqual(cellOf(ownerOf(state)), [3, 7])
  pass(state, 1)
  assert.deepEqual([cellOf(ownerOf(state)), ownerOf(state).wake, ownerOf(state).from], [[3, 7], null, null], 'e lì resta')
})

test('CO-50: chi sta dove arriva un pacco va nella casella accanto; a pari distanza la più a nord, poi la più a ovest', () => {
  const ends = (...around: readonly Piece[]) => {
    const state = newShop()
    for (const piece of around) put(state, piece)
    stand(state, 7, 6)
    put(state, ['wall-shelf-small', 7, 6, S], 'parcel')
    sound(state)
    return cellOf(ownerOf(state))
  }
  assert.deepEqual(ends(), [7, 5])
  assert.deepEqual(ends(['wall-shelf-small', 7, 5, N]), [6, 6])
  assert.deepEqual(ends(['wall-shelf-small', 7, 5, N], ['wall-shelf-small', 6, 6, W]), [8, 6])
  assert.deepEqual(ends(['wall-shelf-small', 7, 5, N], ['wall-shelf-small', 6, 6, W], ['wall-shelf-small', 8, 6, E]), [7, 7])
})

test('CO-50: una sagoma non sposta nessuno, e chi può ancora uscire resta dov’è', () => {
  const state = newShop(), owner = stand(state, 7, 6), other = customer(state, 6, 6)
  put(state, ['wall-shelf-small', 7, 6, S], 'ghost')
  sound(state)
  assert.deepEqual([cellOf(owner), cellOf(other)], [[7, 6], [6, 6]])
  pass(state, 60)
  assert.deepEqual([cellOf(owner), cellOf(other)], [[7, 5], [6, 6]])
})

test('CO-124: chi era dentro resta dentro e chi era fuori resta fuori, anche se la casella più vicina è dall’altra parte del muro', () => {
  const state = newShop(), inside = customer(state, 6, 11), outside = customer(state, 6, 12)
  for (const piece of [['wall-shelf-small', 6, 10, N], ['wall-shelf-small', 5, 11, W], ['wall-shelf-small', 7, 11, E]] as const) put(state, piece)
  put(state, ['wall-shelf-small', 6, 11, N])
  put(state, ['bollard', 6, 12, S])
  // per chi è dentro la più vicina è (6, 12), per chi è fuori (6, 11): di là dal muro
  assert.deepEqual([cellOf(inside), cellOf(outside)], [[6, 9], [5, 12]])
})

test('CO-124: ognuno va solo dove può andare: di là dal muro c’è il retro, e un cliente non ci finisce', () => {
  // attorno a (13, 6) restano libere solo (14, 6), nel retro, e (13, 7), più a sud
  const around = (state: State) => { for (const piece of [['wall-shelf-small', 13, 5, N], ['wall-shelf-small', 12, 6, W], ['wall-shelf-small', 13, 6, S]] as const) put(state, piece) }
  const one = newShop(), guest = customer(one, 13, 6), other = newShop(), owner = stand(other, 13, 6)
  around(one)
  around(other)
  sound(one)
  sound(other)
  assert.deepEqual([cellOf(guest), cellOf(owner)], [[13, 7], [14, 6]])
})

test('CO-53: chi cammina rifà la strada appena arriva un pacco, e arriva lo stesso', () => {
  const state = newShop()
  must(state, go(11, 2))
  pass(state, 0.4)
  // un muro di scaffali attraverso la sua strada, con il passaggio a sinistra
  for (let col = 8; col <= 13; col++) put(state, ['wall-shelf-small', col, 6, S], 'parcel')
  sound(state)
  const path = takeFrame(state).changes.filter(({ is }) => is === 'path').at(-1)
  assert.ok(path?.is === 'path' && Array.from(path.cells, inLot).some(([col, row]) => col === 7 && row === 6), 'la strada disegnata gira attorno')
  const cells: string[] = []
  for (let i = 0; i < 200; i++) { advance(state, state.now + 100); cells.push(cellOf(ownerOf(state)).join()) }
  sound(state)
  assert.deepEqual(cellOf(ownerOf(state)), [11, 2])
  assert.ok(cells.includes('7,6'))
})

test('CO-53: chi viene spostato riparte da lì verso la sua meta; se non ci si arriva più si ferma', () => {
  const state = newShop(), owner = stand(state, 7, 6)
  sendTo(state, owner, cellNumber(lot(7, 10)))
  put(state, ['wall-shelf-small', 7, 6, S], 'parcel')
  assert.deepEqual(cellOf(owner), [7, 5])
  pass(state, 5)
  assert.deepEqual(cellOf(owner), [7, 10])
  sendTo(state, owner, cellNumber(lot(3, 3)))
  put(state, ['wall-shelf-small', 3, 3, S], 'parcel')
  sound(state)
  pass(state, 10)
  assert.deepEqual([owner.goal, owner.wake, owner.from], [null, null, null], 'la meta è sotto il pacco')
})

test('CO-53: vale anche per chi è a metà di un passo: arriva subito nella casella nuova, e non passa sopra il pacco', () => {
  const state = newShop(), owner = stand(state, 7, 8)
  sendTo(state, owner, cellNumber(lot(7, 3)))
  pass(state, 0.5)
  assert.deepEqual([cellOf(owner), owner.from !== null], [[7, 6], true], 'sta entrando in (7, 6)')
  put(state, ['wall-shelf-small', 7, 6, S], 'parcel')
  sound(state)
  assert.deepEqual(cellOf(owner), [7, 5])
  pass(state, 3)
  assert.deepEqual(cellOf(owner), [7, 3])
})

test('chi viene spostato riparte come da fermo: a parità di curve va prima a nord, anche se andava a est (PA-116)', () => {
  const state = newShop(), owner = stand(state, 5, 8)
  sendTo(state, owner, cellNumber(lot(9, 4)))
  owner.heading = E
  put(state, ['wall-shelf-small', 5, 8, S], 'parcel')
  assert.deepEqual(cellOf(owner), [5, 7])
  pass(state, 0.5)
  assert.deepEqual(cellOf(owner), [5, 6])
})

test('alla vista lo spostamento è un tratto «subito» di un terzo di secondo, dalla casella di prima a quella nuova', () => {
  const state = newShop(), owner = stand(state, 7, 6), viewer = new Viewer(state)
  pass(state, 1)
  viewer.next()
  put(state, ['wall-shelf-small', 7, 6, S], 'parcel')
  const [walk, ...others] = readSegments(takeFrame(state))
  assert.deepEqual(others, [])
  assert.deepEqual([walk.action, walk.atOnce, walk.fromX - walk.toX, walk.fromZ - walk.toZ], [ACTION.walk, true, 0, 1])
  assert.ok(Math.abs(walk.end - walk.start - 1 / 3) < 1e-3)
  pass(state, 1)
  assert.deepEqual(readSegments(takeFrame(state)).map(({ action, atOnce }) => [action, atOnce]), [[ACTION.idle, false]], 'poi sta fermo')
  assert.equal(owner.wake, null)
})

test('una vista che segue i messaggi vede le stesse persone di chi arriva adesso, anche dopo che ne sono state spostate tre', () => {
  const state = newShop(), viewer = new Viewer(state)
  customer(state, 7, 6); customer(state, 7, 6); stand(state, 7, 6)
  viewer.next()
  put(state, ['wall-shelf-small', 7, 6, S], 'parcel')
  for (let i = 0; i < 30; i++) { advance(state, state.now + 100); viewer.next(); viewer.same() }
  assert.deepEqual(state.people.map(cellOf), [[7, 5], [7, 5], [7, 5]], 'nella fase 1 ci si può stare in tre')
})

test('in pausa chi viene spostato è già nella casella nuova, e riparte quando il tempo riparte (PA-44)', () => {
  const state = newShop(), owner = stand(state, 7, 6)
  apply(state, { do: 'time.pause', on: true })
  assert.deepEqual(order(state, go(7, 9)), { ok: true })
  put(state, ['wall-shelf-small', 7, 6, S], 'parcel')
  assert.deepEqual([cellOf(owner), owner.since], [[7, 5], state.now])
  apply(state, { do: 'time.pause', on: false })
  pass(state, 5)
  assert.deepEqual(cellOf(owner), [7, 9])
})
