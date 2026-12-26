// Il piedistallo delle miniature (docs/tecnica/negozio-3d.md, 4.6; AS-41): una cosa sola, su fondo trasparente, con gli stessi materiali e la
// stessa luce del negozio. Si guarda sempre dalla stessa parte, e tutta la famiglia dalla stessa distanza: così si vede chi è più grande.
import type { Material, Texture } from 'three'
import { Box3, CanvasTexture, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, Vector3 } from 'three'
import { BUILT_PHASE, FURNITURE, getFurniture } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { Company } from './furniture'
import { GLASS_LAST, colorOf, meshOf } from './furniture'
import type { Area } from './grid'
import { Light } from './light'
import type { Recipe } from './materials'
import { Wardrobe } from './materials'
import { merge } from './merge'
import type { Form, Model } from './model'
import { Palette } from './palette'
import type { Level } from './quality'
import { reflectIn } from './renderer'

/** Quanto è larga, alta e profonda una cosa, in metri. */
interface Size { readonly width: number; readonly height: number; readonly depth: number }

/** Da dove si guarda: di quanto a destra del fronte e di quanto dall'alto, in radianti; quanto è aperto l'occhio, in gradi. */
const SIDE = 0.52, UP = 0.42, FIELD = 20
/** Quanta parte dell'immagine resta vuota intorno al più grande della famiglia. */
const AIR = 0.08

/** Da quanto lontano si vede tutta una cosa di quella misura. */
export function distanceFor({ width, height, depth }: Size): number {
  const half = Math.tan((FIELD * Math.PI) / 360) * (1 - AIR)
  let far = 0
  for (const x of [-width / 2, width / 2]) for (const y of [-height / 2, height / 2]) for (const z of [-depth / 2, depth / 2]) {
    const right = x * Math.cos(SIDE) - z * Math.sin(SIDE), towards = x * Math.sin(SIDE) + z * Math.cos(SIDE)
    const up = y * Math.cos(UP) - towards * Math.sin(UP), near = y * Math.sin(UP) + towards * Math.cos(UP)
    far = Math.max(far, Math.max(Math.abs(right), Math.abs(up)) / half + near)
  }
  return far
}
/** La stessa per tutti gli arredi dello stesso kit, fra quelli che nel gioco ci sono già: basta a vedere il più grande. */
export function distanceOf(id: CatalogId): number {
  const { kit, phase } = getFurniture(id), built = Math.max(phase, BUILT_PHASE)
  return Math.max(...FURNITURE.filter((one) => one.kit === kit && one.phase <= built).map(({ width, height, depth }) => distanceFor({ width, height: height / 1000, depth })))
}

/** Una cosa ferma: ogni vertice sta dov'è. */
const STILL: Recipe = { name: 'still', uniforms: {}, head: 'attribute vec2 aRows;', start: 'float row = aRows.x;', normal: '', place: '' }

export class Pedestal {
  readonly scene = new Scene()
  readonly eye = new PerspectiveCamera(FIELD, 1, 1, 100)
  private readonly palette = new Palette()
  private readonly wardrobe: Wardrobe
  private readonly light: Light
  private readonly opaque: Material
  private readonly glass: Material
  private readonly shadow: Material
  private readonly smudge = new Smudge()
  private meshes: Mesh[] = []

  constructor(level: Level, reflections: Texture) {
    this.wardrobe = new Wardrobe(level, this.palette)
    this.light = new Light(level)
    this.opaque = this.wardrobe.opaque(STILL)
    this.glass = this.wardrobe.glass(STILL)
    this.shadow = this.wardrobe.shadow(STILL)
    reflectIn(this.scene, reflections)
    this.scene.add(this.light.group, this.smudge.mesh)
  }

  /** Mette un modello al posto di quello di prima, con le ante chiuse, e ci porta davanti l'occhio. */
  show({ zones, near }: Model, company: Company, distance: number): void {
    this.clear()
    const colors = this.palette.add(zones, (zone) => colorOf(zone, company)), { least, most } = boxOf(near)
    this.palette.remove(colors)
    for (const kind of ['opaque', 'glass'] as const) {
      const shape = near[kind], merged = shape && merge([{ shape, x: 0, y: 0, z: 0, turn: 0, colors, thing: 0 }])
      if (!merged) continue
      const mesh = meshOf(merged, this[kind])
      if (kind === 'glass') mesh.renderOrder = GLASS_LAST
      else {
        mesh.castShadow = mesh.receiveShadow = true
        mesh.customDepthMaterial = this.shadow
      }
      this.scene.add(mesh)
      this.meshes.push(mesh)
    }
    const area = { minX: least[0], maxX: most[0], minZ: least[2], maxZ: most[2] }, [x, y, z] = least.map((from, side) => (from + most[side]) / 2)
    this.light.cover(area, 0.3)
    this.smudge.under(area)
    const { eye } = this, away = distance * Math.cos(UP)
    eye.position.set(x + Math.sin(SIDE) * away, y + Math.sin(UP) * distance, z + Math.cos(SIDE) * away)
    eye.lookAt(x, y, z)
    eye.clearViewOffset()
    eye.updateMatrixWorld()
    // da vicino la parte davanti sembra più grande, e il disegno verrebbe basso: si sposta il riquadro, non l'occhio, finché sta in mezzo. Si
    // guardano i punti del modello, non gli spigoli della sua scatola: una cassa in alto ha solo il cartello, e resterebbe bassa lo stesso
    const drawn = new Box3(), point = new Vector3()
    for (const shape of [near.opaque, near.glass]) for (let i = 0; i < (shape?.at.length ?? 0); i += 3) drawn.expandByPoint(point.fromArray(shape?.at ?? [], i).project(eye))
    eye.setViewOffset(1, 1, (drawn.min.x + drawn.max.x) / 4, -(drawn.min.y + drawn.max.y) / 4, 1, 1)
  }
  private clear(): void {
    for (const mesh of this.meshes) { this.scene.remove(mesh); mesh.geometry.dispose() }
    this.meshes = []
  }
  dispose(): void {
    this.clear()
    for (const thing of [this.light, this.smudge, this.wardrobe, this.palette]) thing.dispose()
  }
}

/** I due angoli opposti della scatola che contiene una forma. */
function boxOf({ opaque, glass }: Form): { readonly least: readonly number[]; readonly most: readonly number[] } {
  const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity]
  for (const shape of [opaque, glass]) shape?.at.forEach((value, i) => {
    least[i % 3] = Math.min(least[i % 3], value)
    most[i % 3] = Math.max(most[i % 3], value)
  })
  return { least, most }
}

/** Quanto sfuma l'ombra per terra, in metri, quanto è scura, e quanti punti ha per metro. */
const SOFT = 0.22, DARK = 0.42, FINE = 64

/** L'ombra dove una cosa tocca terra: senza, sembra sospesa. */
class Smudge {
  readonly mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
  private readonly canvas = document.createElement('canvas')

  under({ minX, maxX, minZ, maxZ }: Area): void {
    const { mesh, canvas } = this, wide = maxX - minX + SOFT * 2, deep = maxZ - minZ + SOFT * 2, pen = canvas.getContext('2d')
    canvas.width = Math.round(wide * FINE)
    canvas.height = Math.round(deep * FINE)
    if (pen) {
      // si disegna fuori dalla tela, e dentro cade solo l'ombra
      pen.shadowColor = `rgb(16 53 54 / ${DARK})`
      pen.shadowBlur = SOFT * FINE
      pen.shadowOffsetX = canvas.width * 2
      pen.fillRect(SOFT * FINE - canvas.width * 2, SOFT * FINE, canvas.width - SOFT * FINE * 2, canvas.height - SOFT * FINE * 2)
    }
    mesh.material.map?.dispose()
    mesh.material.map = new CanvasTexture(canvas)
    mesh.material.map.colorSpace = SRGBColorSpace
    mesh.material.needsUpdate = true
    mesh.scale.set(wide, 1, deep)
    mesh.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2)
  }
  dispose(): void { this.mesh.material.map?.dispose(); this.mesh.material.dispose(); this.mesh.geometry.dispose() }
}
