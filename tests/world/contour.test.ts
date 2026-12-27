// La riga intorno a ciò che si dipinge (docs/progetto/2-costruire.md, CO-119; docs/tecnica/negozio-3d.md, 6.3). I posti sono scritti a mano: la
// sala va da x 49 a 61 e da z 67 a 77; i muri di fuori sono spessi 16 cm, quello fra sala e retro 8, e la riga ne sta 3 più avanti.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Edge } from '@/shared/basics'
import { lot } from '@/shared/basics'
import type { PaintSpot } from '@/shared/commands'
import type { Patch } from '../../src/world/contour'
import { Contour, LINE, contourOf } from '../../src/world/contour'
import { partsOf } from '../../src/rules/placement'
import { WallMap } from '../../src/world/walls'
import { startStructure } from './shop'

const start = startStructure(), walls = new WallMap(start)
const around = (...spots: PaintSpot[]): Patch[] => contourOf(partsOf(start, spots), (edge) => walls.at(edge))
const floor = (col: number, row: number): PaintSpot => ({ floor: lot(col, row) })
const wall = (col: number, row: number, side: Edge['side'], seen: 0 | 1): PaintSpot => ({ wall: { ...lot(col, row), side }, side: seen })
const lines = (patch: Patch | undefined): string => Object.entries(LINE).flatMap(([name, bit]) => (patch && patch.lines & bit ? [name] : [])).join(' ')
const at = (patches: readonly Patch[], x: number, z: number): Patch | undefined => patches.find((patch) => patch.x === x && patch.z === z)
const near = (value: number, wanted: number, what: string): void => { assert.ok(Math.abs(value - wanted) < 1e-9, `${what}: ${value}, non ${wanted}`) }

test('CO-119: intorno a più caselle passa una riga sola, e non fra l’una e l’altra', () => {
  assert.equal(lines(around(floor(5, 5))[0]), 'up right down left')
  const pair = around(floor(5, 5), floor(6, 5))
  assert.deepEqual([lines(at(pair, 52.5, 70.5)), lines(at(pair, 53.5, 70.5))], ['up down left', 'up right down'])
  // una «L»: nell'angolo che rientra la riga gira, senza lasciare una tacca
  const bent = around(floor(5, 5), floor(6, 5), floor(6, 6))
  assert.deepEqual([lines(at(bent, 53.5, 70.5)), lines(at(bent, 53.5, 71.5))], ['up right downLeft', 'right down left'])
  // in mezzo a una stanza intera non c'è niente da disegnare: restano le caselle del bordo
  assert.equal(around({ room: lot(5, 5), all: 'floor' }).length, 2 * 12 + 2 * 8)
})

test('CO-119: sulle pareti la riga va da un capo all’altro della zona, anche girando un angolo', () => {
  const run = around(wall(5, 2, 'north', 1), wall(6, 2, 'north', 1), wall(7, 2, 'north', 1))
  // chi guarda la parete a nord dalla sala ha l'est a destra
  assert.deepEqual([52.5, 53.5, 54.5].map((x) => lines(run.find((patch) => patch.x === x))), ['up down left', 'up down', 'up right down'])
  // l'angolo a nord ovest della sala: le due pareti si toccano, e lì la riga non scende
  const turned = around(wall(2, 2, 'north', 1), wall(2, 2, 'west', 1))
  assert.deepEqual(turned.map(lines), ['up right down', 'up down left'])
  // lo stesso angolo da fuori
  assert.deepEqual(around(wall(2, 2, 'north', 0), wall(2, 2, 'west', 0)).map(lines), ['up down left', 'up right down'])
  // una stanza intera è chiusa: solo in alto e in basso, tutto intorno
  assert.deepEqual([...new Set(around({ room: lot(5, 5), all: 'walls' }).map(lines))], ['up down'])
  assert.deepEqual([...new Set(around({ room: lot(1, 1), all: 'walls' }).map(lines))], ['up down'])
})

test('CO-119, AS-101: la riga sta appena davanti alla faccia del muro, e arriva fino allo spigolo', () => {
  const [inside] = around(wall(2, 2, 'north', 1)), [outside] = around(wall(2, 2, 'north', 0))
  // dentro la faccia è sulla linea fra le caselle: z 67. Fuori è 16 cm più a nord, e allo spigolo sporge degli stessi 16 cm
  near(inside.z, 67.03, 'dentro'); near(inside.wide, 1, 'dentro'); near(inside.x, 49.5, 'dentro')
  near(outside.z, 66.81, 'fuori'); near(outside.wide, 1.16, 'fuori'); near(outside.x, 49.42, 'fuori')
  // il divisorio sta a cavallo, 4 cm per parte
  const [hall] = around(wall(14, 5, 'west', 0)), [back] = around(wall(14, 5, 'west', 1))
  near(hall.x, 60.93, 'sala'); near(back.x, 61.07, 'retro')
  // vista dalla sala, la parete a nord finisce dove comincia il divisorio: 4 cm prima
  const [last] = around(wall(13, 2, 'north', 1))
  near(last.wide, 0.96, 'contro il divisorio'); near(last.x, 60.48, 'contro il divisorio')
})

test('TECNICA, 9: la riga è una chiamata sola, e se non c’è niente da contornare non se ne fa nessuna', () => {
  const contour = new Contour()
  assert.equal(contour.mesh.visible, false)
  contour.show([{ patches: around({ room: lot(5, 5), all: 'walls' }), fill: 0 }, { patches: around(floor(5, 5)), fill: 0.3 }])
  assert.deepEqual([contour.mesh.visible, contour.mesh.children.length], [true, 0])
  contour.show([])
  assert.equal(contour.mesh.visible, false)
  contour.dispose()
})
