// Dipingere pareti e pavimenti (capitolo 2, «Dipingere»). I numeri vengono dalla pianta di CO-07, contati a mano: la sala è di 12 caselle per 10,
// il retro di 7 per 5, fra loro ci sono 5 bordi, e intorno all'edificio 58 lati di muro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fingerprint, snapshot, takeFrame, type State } from '../../src/rules'
import { checkPaint, paintWith, partsOf, planFrom, tintAt } from '../../src/rules/placement'
import { planOf } from '../../src/rules/plan/plan'
import { structureOf } from '../../src/rules/plan/structure'
import { cellNumber, lot, type Edge, type Tint } from '../../src/shared/basics'
import type { PaintSpot } from '../../src/shared/commands'
import { inLot, must, newShop, order } from './shop'

const HALL = lot(5, 5), BACK = lot(16, 4), DOCK = lot(16, 9), STREET = lot(5, 15)
const wall = (col: number, row: number, side: Edge['side'], seen: 0 | 1): PaintSpot => ({ wall: { ...lot(col, row), side }, side: seen })
const paint = (state: State, tint: Tint | null, ...spots: readonly PaintSpot[]) => order(state, { do: 'paint', spots, tint })
const floors = (state: State): unknown[] => state.plan.floorTints.map(({ cell, tint }) => [...inLot(cell), tint])
const walls = (state: State): unknown[] => state.plan.wallTints.map(({ edge: { col, row, side }, tints }) => [col - 48, row - 66, side, ...tints])
const refused = (state: State, tint: Tint | null, ...spots: readonly PaintSpot[]): unknown => {
  const before = fingerprint(state), reply = paint(state, tint, ...spots)
  assert.equal(fingerprint(state), before, 'un comando rifiutato non cambia niente (ME-102)')
  return reply.ok ? null : reply.why
}

test('CO-112: dipingere è gratis, si vede subito e non serve nessuno che lo faccia, nemmeno con il saldo sotto zero', () => {
  const state = newShop()
  state.money.start = state.money.balance = -5_000
  takeFrame(state)
  assert.ok(paint(state, 12, { room: HALL, all: 'walls' }, { floor: HALL }).ok)
  assert.deepEqual([state.money.balance, state.money.rows, state.tasks], [-5_000, [], []])
  const { changes, count } = takeFrame(state)
  assert.deepEqual([changes.map(({ is, at }) => [is, at]), count], [[['structure', state.now]], 0])
  assert.ok(changes[0].is === 'structure' && changes[0].structure.floorTints[0][cellNumber(HALL)] === 12)
  assert.deepEqual(changes[0].structure, structureOf(state), 'alla vista: l’edificio com’è adesso')
  // la stessa tinta un'altra volta: va bene, e non c'è niente di nuovo
  assert.ok(paint(state, 12, { floor: HALL }).ok)
  assert.deepEqual(takeFrame(state).changes, [])
})

test('CO-113: ogni lato di un muro si colora da solo, e ogni casella di pavimento pure', () => {
  const state = newShop()
  paint(state, 7, wall(5, 2, 'north', 1), { floor: HALL })
  assert.deepEqual([walls(state), floors(state)], [[[5, 2, 'north', null, 7]], [[5, 5, 7]]])
  paint(state, 0, wall(5, 2, 'north', 0), { floor: lot(4, 5) })
  assert.deepEqual([walls(state), floors(state)], [[[5, 2, 'north', 0, 7]], [[4, 5, 0], [5, 5, 7]]])
  // si scrivono sempre in ordine di posto, in qualunque ordine si dipinga
  paint(state, 29, wall(4, 2, 'north', 1), wall(2, 5, 'west', 1), { floor: lot(3, 11) }, { floor: lot(13, 2) })
  assert.deepEqual(walls(state), [[4, 2, 'north', null, 29], [5, 2, 'north', 0, 7], [2, 5, 'west', null, 29]])
  assert.deepEqual(floors(state), [[13, 2, 29], [4, 5, 0], [5, 5, 7], [3, 11, 29]])
  // e la pianta resta quella: dipingere non sposta nessuno
  const plan = planOf(state)
  paint(state, 3, { room: HALL, all: 'floor' })
  assert.equal(planOf(state), plan)
})

test('CO-115: la stanza intera è tutte le sue caselle, o tutti i lati che la guardano; indicando un muro da fuori è tutto l’esterno', () => {
  const count = (spot: PaintSpot): number => partsOf(structureOf(newShop()), [spot]).length
  assert.deepEqual([count({ room: HALL, all: 'floor' }), count({ room: BACK, all: 'floor' })], [120, 35])
  assert.deepEqual([count({ room: HALL, all: 'walls' }), count({ room: BACK, all: 'walls' })], [44, 24])
  assert.deepEqual([count({ room: STREET, all: 'walls' }), count({ room: DOCK, all: 'walls' })], [58, 58])
  // il divisorio è di due stanze, un lato per una: dipinta la sala, il retro resta com'è
  const state = newShop()
  paint(state, 5, { room: HALL, all: 'walls' })
  assert.deepEqual(walls(state).filter((row) => (row as unknown[])[0] === 14).map((row) => (row as unknown[]).slice(3)), Array(10).fill([5, null]))
  assert.equal(state.plan.wallTints.length, 44)
})

test('CO-115: un pezzo largo due bordi prende una tinta sola, anche toccandone metà', () => {
  const state = newShop()
  paint(state, 9, wall(12, 12, 'north', 1))
  assert.deepEqual(walls(state), [[11, 12, 'north', null, 9], [12, 12, 'north', null, 9]])
})

test('CO-80 e CO-115: fuori si dipingono solo i muri; se almeno una casella è al coperto si dipinge quella, e le altre si saltano', () => {
  const state = newShop(), outdoors = { code: 'paint.outdoors' }
  for (const spots of [[{ floor: STREET }], [{ floor: DOCK }], [{ floor: STREET }, { floor: DOCK }], [{ room: STREET, all: 'floor' }], [{ room: DOCK, all: 'floor' }]] as const) {
    assert.deepEqual(refused(state, 4, ...spots), outdoors, JSON.stringify(spots))
    assert.deepEqual(checkPaint(snapshot(state).structure, spots), outdoors)
  }
  assert.ok(paint(state, 4, { floor: STREET }, { floor: HALL }, { floor: DOCK }).ok)
  assert.deepEqual(floors(state), [[5, 5, 4]])
})

test('CO-119: si torna ai colori iniziali, e di ciò che era dipinto non resta niente', () => {
  const state = newShop(), before = fingerprint(state), all: PaintSpot[] = [{ room: HALL, all: 'walls' }, { room: HALL, all: 'floor' }, { room: BACK, all: 'floor' }, { room: STREET, all: 'walls' }]
  must(state, { do: 'paint', spots: all, tint: 16 })
  assert.deepEqual([state.plan.floorTints.length, state.plan.wallTints.length], [155, 63], '155 caselle; i 58 bordi esterni e i 5 divisori')
  must(state, { do: 'paint', spots: all, tint: null })
  assert.equal(fingerprint(state), before)
})

test('CO-116: il contagocce copia la tinta che si vede, anche di una parte mai dipinta', () => {
  const { structure } = paintWith(structureOf(newShop()), [wall(5, 2, 'north', 1), { floor: HALL }], 16), at = (spot: PaintSpot): number => tintAt(structure, spot as never)
  assert.deepEqual([at(wall(5, 2, 'north', 1)), at({ floor: HALL })], [16, 16])
  // AS-16 e AS-17: la sala ha le pareti 1 e il pavimento 3, il retro 0 e 4, e i muri di fuori 0
  assert.deepEqual([at(wall(6, 2, 'north', 1)), at({ floor: lot(6, 5) }), at(wall(16, 2, 'north', 1)), at({ floor: BACK }), at(wall(5, 2, 'north', 0))], [1, 3, 0, 4, 0])
})

test('AS-26: ognuna delle 24 tinte colora una parete e un pavimento; un arredo no, fino alla fase 4', () => {
  const state = newShop()
  for (let tint = 0; tint < 24; tint++) {
    must(state, { do: 'paint', spots: [wall(5, 2, 'north', 1), { floor: HALL }], tint })
    assert.deepEqual([walls(state), floors(state)], [[[5, 2, 'north', null, tint]], [[5, 5, tint]]])
  }
  const [{ id }] = state.furniture
  assert.deepEqual(refused(state, 12, { furniture: id } as unknown as PaintSpot, { floor: HALL }), { code: 'impossible' })
})

test('una tinta che non c’è, un bordo senza muro o un comando fatto male non cambiano niente', () => {
  const state = newShop(), impossible = { code: 'impossible' }
  for (const tint of [30, -1, 255, 3.5, Number.NaN, '4', undefined]) assert.deepEqual(refused(state, tint as never, { floor: HALL }), impossible, String(tint))
  assert.deepEqual(refused(state, 4), impossible, 'nessun colpo')
  assert.deepEqual(refused(state, 4, wall(5, 5, 'north', 0)), impossible)
  for (const odd of [{ floor: { col: 5, row: 5 } }, { wall: { ...lot(5, 2), side: 'north' } }, { wall: { ...lot(5, 2), side: 'north' }, side: 2 }, { room: HALL, all: 'soffitto' }, { room: HALL }, null, 7]) {
    assert.deepEqual(refused(state, 4, odd as never), impossible, JSON.stringify(odd))
  }
  // fuori dalla griglia, o su un piano che non c'è, non si sbaglia riga
  for (const cell of [{ col: 0, row: 70, floor: 0 }, { col: 121, row: 70, floor: 0 }, { ...HALL, floor: 1 }, { ...HALL, floor: -1 }]) assert.deepEqual(refused(state, 4, { floor: cell }), { code: 'paint.outdoors' })
  // tutte e trenta sì
  for (let tint = 0; tint < 30; tint++) must(state, { do: 'paint', spots: [{ floor: HALL }, wall(5, 2, 'north', 0)], tint })
})

test('la copia della pianta che tiene la vista dà gli stessi colori delle regole', () => {
  const state = newShop(), copy = planFrom(snapshot(state)), spots: PaintSpot[] = [{ room: BACK, all: 'walls' }, { floor: lot(3, 3) }]
  const seen = paintWith(copy.structure, spots, 21).structure
  must(state, { do: 'paint', spots, tint: 21 })
  assert.deepEqual([seen.floorTints, new Set(seen.wallTints)], [structureOf(state).floorTints, new Set(structureOf(state).wallTints)])
})
