// Il tetto che chiude l'edificio visto da fuori (AS-56), senza browser: la forma nasce dalla pianta, e ciò che copre non si clicca. Come si vede
// lo guarda outside.game.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { StructureLook } from '../../src/shared/frame'
import { cellNumber, lot } from '../../src/shared/basics'
import { Wardrobe } from '../../src/world/materials'
import { Palette } from '../../src/world/palette'
import { WALL } from '../../src/world/plain'
import { LEVELS } from '../../src/world/quality'
import { Roof, outlineOf, roofShape } from '../../src/world/roof'
import { startStructure } from './shop'

/** La pianta di partenza con altre stanze: `room` 0 toglie la casella. */
function planned(...changes: readonly (readonly [col: number, row: number, room: number])[]): StructureLook {
  const structure = startStructure()
  for (const [col, row, room] of changes) structure.rooms[0][cellNumber(lot(col, row))] = room
  return structure
}
/** Quanta pianta coprono i triangoli della lastra, in caselle: contano solo quelli che guardano in su. */
function slabOf(structure: StructureLook): number {
  const { shape: { at, index, data } } = roofShape(structure, 0) ?? assert.fail('manca il tetto'), low = WALL.high + 0.05
  let area = 0
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]]
    if (data[a * 4] !== 0 || [a, b, c].some((one) => Math.abs(at[one * 3 + 1] - low) > 0.001)) continue
    const turned = (at[b * 3 + 2] - at[a * 3 + 2]) * (at[c * 3] - at[a * 3]) - (at[b * 3] - at[a * 3]) * (at[c * 3 + 2] - at[a * 3 + 2])
    assert.ok(turned > 0, 'un triangolo della lastra guarda in giù')
    area += turned / 2
  }
  return area
}

test('AS-45, AS-56: la cornice sporge meno dell’insegna, così dall’alto non le copre la cima', () => {
  // il negozio di partenza finisce a z = 77; il muro è spesso 16 cm, l'insegna 10, e ci sta davanti di 4 mm
  const { at } = (roofShape(startStructure(), 0) ?? assert.fail()).shape
  let south = 0
  for (let i = 2; i < at.length; i += 3) south = Math.max(south, at[i])
  assert.ok(south > 77 + 0.16 && south < 77 + 0.16 + 0.004 + 0.1, `fino a ${south}`)
})

test('AS-56: il tetto copre tutte le stanze e solo quelle, la zona di scarico no, e se il negozio cresce lo segue', () => {
  const before = startStructure(), rooms = 12 * 10 + 7 * 5
  assert.ok(Math.abs(slabOf(before) - rooms) < 0.01, `${slabOf(before)} caselle`)
  assert.ok(Math.abs(slabOf(planned([21, 2, 2], [21, 3, 2])) - rooms - 2) < 0.01)
  const covers = roofShape(before, 0)?.covers ?? assert.fail(), dock = lot(17, 9), sales = lot(5, 5)
  assert.deepEqual([covers(sales.col, sales.row), covers(dock.col, dock.row)], [true, false])
  assert.equal(roofShape(before, 1), null, 'dove non ci sono stanze non c’è tetto')
})

test('AS-56: la cornice gira intorno a ogni bordo, anche a quello di un cortile, e due pezzi che si toccano con un angolo hanno la loro', () => {
  const corners = (...cells: readonly (readonly [number, number])[]): number[] => outlineOf(cells, (col, row) => cells.some(([x, z]) => x === col && z === row)).map((loop) => loop.length).sort()
  assert.deepEqual(corners([5, 5]), [4])
  assert.deepEqual(corners([5, 5], [6, 5], [5, 6]), [6])
  assert.deepEqual(corners([5, 5], [6, 6]), [4, 4])
  assert.deepEqual(corners([4, 4], [5, 4], [6, 4], [4, 5], [6, 5], [4, 6], [5, 6], [6, 6]), [4, 4])
})

test('AS-56: a tetto chiuso lo sguardo si ferma lì sopra, e appena comincia a chiudersi; aperto, passa', () => {
  const palette = new Palette(), roof = new Roof(palette, new Wardrobe(LEVELS.low, palette), () => ({ band: '#00836b' })), { col, row } = lot(6, 6)
  roof.show(startStructure(), 0)
  const gaze = { eye: { x: col, y: 20, z: row + 10 }, ground: { x: col, z: row } }
  assert.equal(roof.under(gaze), null)
  assert.equal(roof.update(true, 0.05), true)
  assert.ok(Math.abs((roof.under(gaze) ?? 0) - (1 - WALL.high / 20)) < 1e-9)
  assert.deepEqual([roof.update(true, 1), roof.seen, roof.update(true, 1)], [true, 1, false])
  // davanti alla facciata non c'è niente di coperto
  assert.equal(roof.under({ eye: { x: col, y: 20, z: row + 30 }, ground: { x: col, z: lot(6, 14).row } }), null)
  assert.deepEqual([roof.update(false, 1), roof.under(gaze)], [true, null])
  roof.dispose()
})
