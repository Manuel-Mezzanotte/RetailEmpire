// Il terreno (docs/tecnica/negozio-3d.md, 5.1): che cosa c'è disegnato in ogni casella.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Cell } from '@/shared/basics'
import { lot } from '@/shared/basics'
import type { Mesh } from 'three'
import { Furniture } from '../../src/world/furniture'
import { groundCells, isPavement } from '../../src/world/ground'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { diskModels } from './disk'
import { furniture, startStructure } from './shop'

/** La strada continua per 20 metri oltre i due capi dell'isolato, che è largo 120 (negozio-3d.md, 5.1). */
const BEYOND = 20, WIDE = 160
/** Che cosa c'è in una casella: colore e disegno. Uguale vuol dire stesso pavimento. */
function floorOf(cells: Uint8Array): (cell: Pick<Cell, 'col' | 'row'>) => string {
  return ({ col, row }) => { const at = ((row - 1) * WIDE + col - 1 + BEYOND) * 4; return cells.subarray(at, at + 4).join(' ') }
}
const area = (fromCol: number, toCol: number, fromRow: number, toRow: number): Cell[] => Array.from({ length: (toCol - fromCol + 1) * (toRow - fromRow + 1) }, (_, i) => lot(fromCol + (i % (toCol - fromCol + 1)), fromRow + Math.floor(i / (toCol - fromCol + 1))))
/** CO-09: il marciapiede davanti all'edificio, profondo due caselle, e il vialetto che arriva alla strada. */
const BEFORE = area(2, 20, 12, 13), PATH = area(14, 15, 14, 18)
const all = (floor: (cell: Pick<Cell, 'col' | 'row'>) => string, cells: readonly Pick<Cell, 'col' | 'row'>[]): string[] => [...new Set(cells.map(floor))]

test('CO-09, CO-10: il marciapiede di chi gioca, il vialetto e quello pubblico sono un pavimento solo', () => {
  const floor = floorOf(groundCells(startStructure(), 0, [...BEFORE, ...PATH])), beside = [lot(3, 14), lot(16, 14), lot(13, 18)]
  // quello pubblico: le righe 85 e 86, per tutto l'isolato e venti metri oltre i due capi
  const street = [85, 86].flatMap((row) => Array.from({ length: WIDE }, (_, i) => ({ col: i + 1 - BEYOND, row })))
  assert.equal(all(floor, [...BEFORE, ...PATH, ...street]).length, 1)
  // accanto al vialetto c'è l'asfalto, che è un'altra cosa; oltre il marciapiede comincia la strada
  assert.equal(all(floor, beside).length, 1)
  assert.equal(new Set([floor(PATH[0]), floor(beside[0]), floor({ col: 60, row: 87 })]).size, 3)
  assert.equal(all(floor, [{ col: -19, row: 87 }, { col: 140, row: 95 }, { col: 60, row: 90 }]).length, 1)
})

test('CO-35: tolto un marciapiede, sotto torna l’asfalto; e quello di un altro piano non c’entra', () => {
  const with1 = floorOf(groundCells(startStructure(), 0, [lot(5, 15)])), without = floorOf(groundCells(startStructure(), 0))
  assert.notEqual(with1(lot(5, 15)), without(lot(5, 15)))
  assert.equal(without(lot(5, 15)), without(lot(20, 15)))
  assert.equal(floorOf(groundCells(startStructure(), 0, [{ ...lot(5, 15), floor: 1 }]))(lot(5, 15)), without(lot(5, 15)))
})

test('CO-126: un terreno è prato finché non lo si compra, e poi asfalto tutto intero', () => {
  // il medio a ovest: 24 × 30 caselle, dalla (37, 37) alla (60, 66); più a sud c'è il piccolo, che resta in vendita (CO-14)
  const land = [{ col: 37, row: 37 }, { col: 60, row: 66 }, { col: 48, row: 50 }], outside = [{ col: 36, row: 37 }, { col: 37, row: 36 }, { col: 48, row: 67 }]
  const before = floorOf(groundCells(startStructure(), 0)), after = floorOf(groundCells({ ...startStructure(), lots: [0, 3] }, 0)), asphalt = before(lot(22, 3)), grass = before({ col: 10, row: 10 })
  assert.notEqual(asphalt, grass)
  assert.deepEqual([all(before, land), all(before, outside)], [[grass], [grass]])
  assert.deepEqual([all(after, land), all(after, outside)], [[asphalt], [grass]])
})

test('negozio-3d, 5.1: il marciapiede lo disegna il terreno, e fra gli arredi resta solo per chi ci clicca; i posti auto si vedono', async () => {
  const library = new Library(diskModels(), () => {}), palette = new Palette(), shown = new Furniture(library, palette, new Wardrobe(LEVELS.high, palette), () => ({ main: '#00836b', second: '#f08019' }))
  await library.want({ furniture: ['sidewalk', 'parking-space'] })
  shown.put(1, furniture(1, 'sidewalk', 1, [5, 12, 2]))
  shown.update(true, 0)
  assert.equal(shown.group.children.length, 0)
  assert.ok(isPavement(shown.get(1)?.look.model ?? ''))
  shown.put(2, furniture(2, 'parking-space', 1, [2, 14, 2]))
  shown.update(true, 0)
  // le strisce: sopra l'asfalto quanto basta a non sfarfallare, e sotto i segni a terra
  const heights = shown.group.children.flatMap((child) => Array.from((child as Mesh).geometry.getAttribute('position').array).filter((_, i) => i % 3 === 1))
  assert.ok(heights.length > 0 && Math.min(...heights) >= 0.001 && Math.max(...heights) < 0.012, `da ${Math.min(...heights)} a ${Math.max(...heights)}`)
})
