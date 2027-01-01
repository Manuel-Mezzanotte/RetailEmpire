// La luce dalle finestre (docs/progetto/2-costruire.md, CO-127; docs/tecnica/negozio-3d.md, 5.3): su quali caselle cade, e come sfuma.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CatalogId, Edge } from '@/shared/basics'
import { lot } from '@/shared/basics'
import type { StructureLook } from '@/shared/frame'
import type { Material } from 'three'
import { edgeKey, edgesOf } from '../../src/world/grid'
import { Ground } from '../../src/world/ground'
import { LEVELS } from '../../src/world/quality'
import { WindowLight, lightAt, litCells } from '../../src/world/window-light'
import { startStructure } from './shop'

/** La facciata della sala è il lato a nord della riga 12 del lotto, dalla colonna 2 alla 13; la porta è alle colonne 11 e 12. */
const facade = (col: number): Edge => ({ ...lot(col, 12), side: 'north' })
const NAME = { window: 'structure-window', large: 'structure-wall-with-large-window', small: 'structure-wall-with-window', wall: 'structure-wall', partition: 'structure-partition' } satisfies Record<string, CatalogId>
/** L'edificio di partenza con questi pezzi al posto di quelli che coprono. */
function rebuilt(...pieces: readonly { readonly edge: Edge; readonly piece: CatalogId; readonly wide?: number }[]): StructureLook {
  const start = startStructure(), covered = new Set(pieces.flatMap(({ edge, wide }) => edgesOf(edge, wide ?? 1).map(edgeKey)))
  return { ...start, edges: [...start.edges.filter(({ edge }) => !covered.has(edgeKey(edge))), ...pieces.map(({ edge, piece }) => ({ edge, piece, opens: false, back: 0 }))] }
}
/** Le caselle illuminate, contando dal lotto: «colonna riga». La luce della porta di partenza, che c'è sempre, si toglie. */
const DOOR = ['11 11', '12 11', '11 10', '12 10']
const cells = (structure: StructureLook): string[] => litCells(structure, 0).map(({ col, row }) => `${col - 48} ${row - 66}`).sort()
const added = (structure: StructureLook): string[] => cells(structure).filter((cell) => !DOOR.includes(cell))

test('CO-127: la striscia è lunga 1 casella con la finestra, 2 con quella grande, 3 con la vetrata, 2 con l’ingresso; il portone del retro e i muri pieni non ne fanno', () => {
  assert.deepEqual(cells(startStructure()), [...DOOR].sort())
  assert.deepEqual(added(rebuilt({ edge: facade(4), piece: NAME.small })), ['4 11'])
  assert.deepEqual(added(rebuilt({ edge: facade(4), piece: NAME.large, wide: 2 })), ['4 10', '4 11', '5 10', '5 11'])
  assert.deepEqual(added(rebuilt({ edge: facade(4), piece: NAME.window })), ['4 10', '4 11', '4 9'])
})

test('CO-127: la striscia entra da ogni lato dell’edificio, e va dritta', () => {
  // il muro a ovest della sala è il lato a ovest della colonna 2, quello a nord il lato a nord della riga 2
  assert.deepEqual(added(rebuilt({ edge: { ...lot(2, 5), side: 'west' }, piece: NAME.window })), ['2 5', '3 5', '4 5'])
  assert.deepEqual(added(rebuilt({ edge: { ...lot(5, 2), side: 'north' }, piece: NAME.window })), ['5 2', '5 3', '5 4'])
  // la sala confina a est con lo scarico, che è all'aperto, dalla riga 7 in giù
  assert.deepEqual(added(rebuilt({ edge: { ...lot(14, 8), side: 'west' }, piece: NAME.window })), ['11 8', '12 8', '13 8'])
})

test('CO-127: un muro ferma la luce', () => {
  assert.deepEqual(added(rebuilt({ edge: facade(4), piece: NAME.window }, { edge: { ...lot(4, 10), side: 'north' }, piece: NAME.partition })), ['4 10', '4 11'])
})

test('CO-127: ogni piano ha la sua luce', () => {
  const { rooms, ...rest } = startStructure(), upstairs: Edge = { ...facade(4), floor: 1 }
  const both = { ...rest, rooms: [rooms[0], rooms[0]], edges: [...rest.edges, { edge: upstairs, piece: NAME.window, opens: false, back: 0 }] }
  assert.deepEqual(cells(both), [...DOOR].sort())
  assert.deepEqual(litCells(both, 1).map(({ col, row }) => `${col - 48} ${row - 66}`).sort(), ['4 10', '4 11', '4 9'])
})

test('negozio-3d, 5.3: la striscia sfuma dove intorno è buio, non contro un muro né contro il vetro, e fra due vetrate accanto non c’è una riga', () => {
  const lit = litCells(rebuilt({ edge: facade(4), piece: NAME.window }, { edge: facade(5), piece: NAME.window }), 0)
  const near = (col: number, x: number, z: number, row = 11): number => { const { fades } = lit.find((one) => one.col === col + 48 && one.row === row + 66) ?? assert.fail(); return lightAt(fades, x, z) }
  // contro il vetro, e a cavallo fra le due
  assert.equal(near(4, 0.5, 1), 1)
  assert.deepEqual([near(4, 1, 0.5), near(5, 0, 0.5)], [1, 1])
  // di lato, e in fondo dopo tre caselle
  assert.deepEqual([near(4, 0, 0.5), near(5, 1, 0.5), near(4, 0.5, 0, 9)], [0, 0, 0])
  assert.ok(near(4, 0.2, 0.5) > 0.3 && near(4, 0.2, 0.5) < 0.7)
  assert.equal(near(4, 0.5, 0.5), 1)
})

test('negozio-3d, 5.3: accanto a una striscia più corta la luce non ha scalini, neanche nell’angolo', () => {
  const lit = litCells(rebuilt({ edge: facade(4), piece: NAME.window }, { edge: facade(5), piece: NAME.small }), 0)
  const fadesOf = (col: number, row: number): number => (lit.find((one) => one.col === col + 48 && one.row === row + 66) ?? assert.fail()).fades
  for (let i = 0; i <= 10; i++) {
    // fra la prima casella della vetrata e quella della finestra, e fra la prima e la seconda della vetrata
    assert.ok(Math.abs(lightAt(fadesOf(4, 11), 1, i / 10) - lightAt(fadesOf(5, 11), 0, i / 10)) < 1e-9, `di lato, ${i}`)
    assert.ok(Math.abs(lightAt(fadesOf(4, 11), i / 10, 0) - lightAt(fadesOf(4, 10), i / 10, 1)) < 1e-9, `in fondo, ${i}`)
  }
})

test('negozio-3d, 5.3: il disegno ha dieci punti per metro, è buio dove non arriva luce, e si rifà solo se la luce cambia', () => {
  const light = new WindowLight(), { image } = light.texture, drawn = (): number => light.texture.version
  const at = (x: number, z: number): number => image.data?.[Math.floor(z * 10) * image.width + Math.floor(x * 10)] ?? NaN
  // l'isolato è largo 120 metri e profondo 86, con la strada
  assert.deepEqual([image.width, image.height], [1200, 860])
  const plain = startStructure(), glazed = rebuilt({ edge: facade(4), piece: NAME.window })
  light.show(plain, 0)
  // la colonna 4 del lotto va da x 51 a 52; la facciata è a z 77
  assert.equal(at(51.5, 76.5), 127)
  const before = drawn()
  light.show(glazed, 0)
  assert.equal(drawn(), before + 1)
  assert.deepEqual([at(51.5, 76.5), at(51.5, 74.6), at(51.5, 73.5), at(50.5, 76.5), at(51.5, 77.5)], [255, 255, 127, 127, 127])
  light.show({ ...glazed, wallTints: [{ edge: facade(5), tints: [8, 8] }] }, 0)
  assert.equal(drawn(), before + 1, 'una parete dipinta non cambia la luce')
  light.show(plain, 0)
  assert.equal(at(51.5, 76.5), 127)
})

test('negozio-3d, 8: la luce delle finestre si spegne per qualità, e da spenta il pavimento non la legge', () => {
  const read = (windowLight: boolean): boolean => 'WINDOW_LIGHT' in ((new Ground({ ...LEVELS.medium, windowLight }).mesh.material as Material).defines ?? {})
  assert.deepEqual([read(true), read(false)], [true, false])
})
