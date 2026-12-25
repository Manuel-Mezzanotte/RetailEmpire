// Niente sfarfalla: nel negozio montato non ci sono due facce di colore diverso sullo stesso piano (docs/tecnica/negozio-3d.md, 11). Qui si
// guarda fra un pezzo e l'altro; dentro un modello solo lo controlla `npm run models:check`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { InstancedBufferGeometry, Mesh, Object3D } from 'three'
import { Camera as Eye, Vector3 } from 'three'
import { fullPlan, startStructure } from '../../src/stand-in/world'
import { BUILDING_COLORS, Building } from '../../src/world/building'
import { Camera } from '../../src/world/camera'
import { Furniture } from '../../src/world/furniture'
import { Wardrobe } from '../../src/world/materials'
import { Library } from '../../src/world/models'
import { Palette, ZONES } from '../../src/world/palette'
import { LEVELS } from '../../src/world/quality'
import { lookThrough } from '../../src/world/renderer'
import { diskModels } from './disk'
import type { Fight, Solid } from './same-plane'
import { fightsIn, summary } from './same-plane'

const plan = fullPlan(), library = new Library(diskModels(), () => {})
await library.want(plan.furniture.map(({ now }) => now.model))

/** Le forme che si vedono, con il colore vero di ogni vertice al posto del nome: due facce uguali possono stare insieme. In cima ai muri c'è il taglio, di un colore solo. */
function solidsOf(name: string, meshes: readonly Object3D[], palette: Palette): Solid[] {
  const paint = palette.colors.image.data as Uint8Array
  return meshes.map((mesh) => {
    const { geometry } = mesh as Mesh, position = geometry.getAttribute('position'), data = geometry.getAttribute('aData'), rows = geometry.getAttribute('aRows'), index = geometry.getIndex()
    assert.ok(index)
    // ogni arredo ha la sua riga nella tabella delle cose; ciò che sta piatto per terra le ha tutte uguali
    return { at: position.array, index: index.array, name, owner: name === 'arredo' ? (v) => String(rows.getY(v) || `${Math.floor(position.getX(v))} ${Math.floor(position.getZ(v))}`) : undefined, about: (v) => { if (name === 'muro' && position.getY(v) > 3.198) return 'taglio'; const at = (rows.getX(v) * ZONES + data.getX(v)) * 4; return `#${Buffer.from(paint.subarray(at, at + 3)).toString('hex')}` } }
  })
}

/** La testa di un battiscopa o di una fascia, sulla linea fra due caselle: o c'è un altro pezzo, o un telaio, o sta dentro un pilastrino. */
const atWallEnd = ({ first, second, at, normal }: Fight): boolean => {
  const [x, , z] = at, along = Math.abs(normal[0]) > 0.99 ? x : Math.abs(normal[2]) > 0.99 ? z : NaN
  return first.startsWith('muro') && second.startsWith('muro') && Math.abs(along - Math.round(along)) < 1e-4
}

test('negozio-3d, 11: due arredi vicini, o un arredo e il suo muro, non hanno facce di colori diversi sullo stesso piano', () => {
  const palette = new Palette(), wardrobe = new Wardrobe(LEVELS.high, palette)
  const furniture = new Furniture(library, palette, wardrobe, () => ({ main: '#00836b', second: '#f08019' })), building = new Building(library.building, palette, wardrobe, () => ({ ...BUILDING_COLORS, band: '#00836b', trim: '#f08019' }))
  for (const { slot, now } of plan.furniture) furniture.put(slot, now)
  building.show(startStructure(), 0)
  for (const near of [true, false]) {
    furniture.update(near, 0)
    const shown = furniture.group.children.filter((child) => child.visible && ((child as Mesh).geometry as InstancedBufferGeometry).instanceCount > 0)
    assert.ok(shown.length > 0)
    const fights = fightsIn([...solidsOf('arredo', shown, palette), ...solidsOf('muro', building.group.children, palette)])
    assert.deepEqual(summary(fights.filter((fight) => !atWallEnd(fight))), [], near ? 'da vicino' : 'da lontano')
  }
})

test('negozio-3d, 11: a qualunque distanza la scheda distingue due facce lontane un millimetro', () => {
  // la profondità ha 24 bit, e quasi tutti servono a ciò che è vicino: più il piano vicino è lontano, meglio si distingue il resto
  const camera = new Camera(), eye = new Eye()
  for (const distance of [4, 8, 13, 28, 60, 92]) {
    camera.view.distance = distance
    lookThrough(eye, camera, 1440, 900)
    const depthAt = (away: number): number => new Vector3(0, 0, -away).applyMatrix4(eye.projectionMatrix).z / 2
    // fino al pavimento in fondo allo schermo, lontano una volta e mezza
    const steps = Math.abs(depthAt(distance * 1.5) - depthAt(distance * 1.5 - 0.001)) * 2 ** 24
    assert.ok(steps > 1.5, `a ${distance} metri un millimetro sono ${steps.toFixed(2)} gradini`)
  }
})
