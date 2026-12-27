// Che cosa si dipinge (docs/progetto/2-costruire.md, CO-113, CO-115, CO-116 e CO-119). I numeri vengono dalla pianta di CO-07, contati a mano: la sala è di 12
// caselle per 10, il retro di 7 per 5, e intorno all'edificio ci sono 58 lati di muro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Edge, Tint } from '@/shared/basics'
import { cellNumber, lot } from '@/shared/basics'
import type { PaintSpot } from '@/shared/commands'
import type { StructureLook } from '@/shared/frame'
import { START_TINTS, TINTS } from '@/shared/tints'
import { BUILDING_COLORS } from '../../src/world/building'
import { GROUND_COLORS } from '../../src/world/ground'
import { firstOf, paintWith, partKey, partsOf, tintAt, type Part } from '../../src/rules/placement'
import { startStructure } from './shop'

const HALL = lot(5, 5), BACK = lot(16, 4), DOCK = lot(16, 9), STREET = lot(5, 15)
const wall = (col: number, row: number, side: Edge['side'], seen: 0 | 1): Extract<Part, { wall: Edge }> => ({ wall: { ...lot(col, row), side }, side: seen })
const count = (spot: PaintSpot, structure = startStructure()): number => partsOf(structure, [spot]).length
const names = (parts: readonly Part[]): string[] => parts.map(partKey)
/** La tinta scritta per un lato di un muro. */
const written = ({ wallTints }: StructureLook, { wall: { col, row, side }, side: seen }: ReturnType<typeof wall>): Tint | null | undefined =>
  wallTints.find(({ edge }) => edge.col === col && edge.row === row && edge.side === side)?.tints[seen]

test('CO-115: la stanza intera è tutte le sue caselle, o tutti i lati di muro che la guardano', () => {
  assert.deepEqual([count({ room: HALL, all: 'floor' }), count({ room: BACK, all: 'floor' })], [120, 35])
  assert.deepEqual([count({ room: HALL, all: 'walls' }), count({ room: BACK, all: 'walls' })], [44, 24])
  // il divisorio è di tutte e due le stanze, un lato per una: dipinta la sala, il retro resta com'è
  const hall = names(partsOf(startStructure(), [{ room: HALL, all: 'walls' }])), back = names(partsOf(startStructure(), [{ room: BACK, all: 'walls' }]))
  assert.ok(hall.includes(partKey(wall(14, 5, 'west', 0))) && back.includes(partKey(wall(14, 5, 'west', 1))))
  assert.deepEqual(hall.filter((name) => back.includes(name)), [])
})

test('CO-115: «tutta la stanza» da fuori è tutto l’esterno, anche il muro verso lo scarico; il terreno non si dipinge', () => {
  const outside = partsOf(startStructure(), [{ room: STREET, all: 'walls' }])
  assert.equal(outside.length, 58)
  assert.ok(names(outside).includes(partKey(wall(14, 9, 'west', 1))), 'la sala vista dallo scarico')
  assert.deepEqual(names(partsOf(startStructure(), [{ room: DOCK, all: 'walls' }])), names(outside))
  for (const cell of [STREET, DOCK]) assert.deepEqual([count({ floor: cell }), count({ room: cell, all: 'floor' })], [0, 0])
  // fuori dalla griglia non c'è niente, e non si sbaglia riga
  assert.equal(count({ floor: { col: 0, row: 70, floor: 0 } }), 0)
})

test('CO-115: un bordo senza muro non si dipinge, un pezzo largo due si dipinge tutto, e una parte toccata due volte conta una volta', () => {
  assert.equal(count(wall(5, 5, 'north', 0)), 0)
  // la porta comincia alla colonna 11: il pennello ne tocca la seconda metà
  assert.deepEqual(names(partsOf(startStructure(), [wall(12, 12, 'north', 1)])), [wall(11, 12, 'north', 1), wall(12, 12, 'north', 1)].map(partKey))
  assert.equal(partsOf(startStructure(), [{ floor: HALL }, { floor: lot(6, 5) }, { floor: HALL }, { room: HALL, all: 'floor' }]).length, 120)
})

test('CO-113: si colora un lato solo, e del pavimento solo quelle caselle; l’edificio di prima non cambia', () => {
  const before = startStructure(), side = wall(5, 2, 'north', 1), { structure, changed } = paintWith(before, [side, { floor: HALL }], 12)
  assert.deepEqual(names(changed), names([side, { floor: HALL }]))
  assert.deepEqual(structure.wallTints, [{ edge: side.wall, tints: [null, 12] }])
  assert.deepEqual([...structure.floorTints[0]].flatMap((tint, cell) => (tint === 255 ? [] : [[cell, tint]])), [[cellNumber(HALL), 12]])
  assert.deepEqual(before, startStructure())
  // la stessa tinta di nuovo non cambia niente: è lo stesso edificio
  assert.equal(paintWith(structure, [side, { floor: HALL }], 12).structure, structure)
  // dall'altra parte un'altra tinta: ognuno tiene la sua
  assert.deepEqual(paintWith(structure, [{ ...side, side: 0 }], 9).structure.wallTints[0].tints, [9, 12])
})

test('CO-119: si torna ai colori iniziali, e di ciò che era dipinto non resta niente', () => {
  const before = startStructure(), all: PaintSpot[] = [{ room: HALL, all: 'walls' }, { room: HALL, all: 'floor' }]
  const painted = paintWith(before, all, 16), back = paintWith(painted.structure, all, null)
  assert.deepEqual([painted.changed.length, back.changed.length], [164, 164])
  assert.deepEqual(back.structure, before)
  // dove non si è mai dipinto non c'è niente da togliere
  assert.equal(paintWith(before, all, null).structure, before)
})

test('CO-116: il contagocce prende la tinta che si vede: quella data, o quella con cui la parte è nata', () => {
  const start = startStructure(), { structure } = paintWith(start, [wall(5, 2, 'north', 1), { floor: HALL }], 16)
  assert.deepEqual([tintAt(structure, wall(5, 2, 'north', 1)), tintAt(structure, { floor: HALL })], [16, 16])
  // l'altro lato dello stesso muro è ancora bianco, come tutto l'esterno
  assert.equal(TINTS[tintAt(structure, wall(5, 2, 'north', 0))].color, BUILDING_COLORS.outside)
  assert.equal(TINTS[tintAt(start, wall(5, 2, 'north', 1))].color, BUILDING_COLORS.wall)
  assert.equal(TINTS[tintAt(start, wall(16, 2, 'north', 1))].color, BUILDING_COLORS.back)
  assert.deepEqual([HALL, BACK].map((floor) => TINTS[tintAt(start, { floor })].color), [GROUND_COLORS.sales, GROUND_COLORS.back])
  // il grigio del pavimento su una parete resta quel grigio, e non diventa «il colore di partenza» della parete
  const copied = paintWith(start, [wall(5, 2, 'north', 1)], tintAt(start, { floor: HALL })).structure
  assert.equal(written(copied, wall(5, 2, 'north', 1)), START_TINTS.sales.floor)
})

test('CO-115: una stanza ha un nome solo, da qualunque casella la si indichi', () => {
  const start = startStructure()
  assert.deepEqual([firstOf(start, HALL), firstOf(start, lot(13, 11))], [lot(2, 2), lot(2, 2)])
  assert.deepEqual(firstOf(start, BACK), lot(14, 2))
  assert.deepEqual([firstOf(start, STREET), firstOf(start, DOCK)], [{ col: 1, row: 1, floor: 0 }, { col: 1, row: 1, floor: 0 }])
})
