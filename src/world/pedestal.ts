// Il piedistallo delle miniature (docs/tecnica/negozio-3d.md, 4.6; AS-41): una cosa sola, su fondo trasparente, con gli stessi materiali e la
// stessa luce del negozio. Si guarda sempre dalla stessa parte. Una famiglia di arredi dalla stessa distanza, così si vede chi è più grande;
// una confezione da dove riempie il riquadro, perché di lei conta quale è.
import type { Material, Texture } from 'three'
import { Box3, CanvasTexture, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, Vector3 } from 'three'
import { FURNITURE, STRUCTURE, getFurniture, isBuilt } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { FurnitureModel } from '../shared/catalog'
import type { Zone } from '../shared/models'
import { buildingIn, wallPiece, zoneColor } from './building'
import type { Company } from './furniture'
import { GLASS_LAST, colorOf, meshOf } from './furniture'
import { boxSize, sizeOf, stretch } from './goods'
import type { Layers } from './layers'
import { Light } from './light'
import type { Recipe } from './materials'
import { Wardrobe } from './materials'
import { merge } from './merge'
import type { Form, Model, Pack } from './model'
import { Palette } from './palette'
import { WALL } from './plain'
import type { Level } from './quality'
import { reflectIn } from './renderer'
import { SERIES, Series } from './series'

/** Quanto è larga, alta e profonda una cosa, in metri. */
interface Size { readonly width: number; readonly height: number; readonly depth: number }

/** Stampa un foglio: la confezione, o l'etichetta di un collo. */
type Print = (pen: CanvasRenderingContext2D) => void

/** Da dove si guarda: di quanto a destra del fronte e di quanto dall'alto, in radianti; quanto è aperto l'occhio, in gradi. */
const SIDE = 0.52, UP = 0.42, FIELD = 20
/** Quanta parte dell'immagine resta vuota intorno al più grande della famiglia, o a una confezione. */
const AIR = 0.08
/** Una confezione si guarda un po' più da davanti: su una bottiglia o un vasetto il nome gira intorno, e di lato se ne perderebbe un pezzo. */
const PACK_SIDE = 0.3
/** Quanto sfuma l'ombra per terra, in metri: quella di un arredo e quella di una confezione. */
const SOFT = 0.22, PACK_SOFT = 0.12
/** Quante volte ci si avvicina a una confezione finché riempie il riquadro: ogni volta l'errore si divide per dieci. */
const CLOSER = 3
const UPWARDS = new Vector3(0, 1, 0)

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
  const model = getFurniture(id), isThere = (one: FurnitureModel): boolean => isBuilt(one) || (!isBuilt(model) && one.phase <= model.phase)
  return Math.max(...FURNITURE.filter((one) => one.kit === model.kit && isThere(one)).map(({ width, height, depth }) => distanceFor({ width, height: height / 1000, depth })))
}

/** La stessa per tutti i pezzi di muro: uno da due caselle si vede largo il doppio. */
const WALLS_FROM = Math.max(...STRUCTURE.filter((piece) => piece.paidBy.includes('edge') && isBuilt(piece)).map(({ width }) => distanceFor({ width: width ?? 1, height: WALL.high, depth: WALL.thick })))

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
  /** Una confezione si disegna come sui ripiani, con il materiale della merce. */
  private readonly packs = new Group()
  private readonly paper: Material
  private readonly paperShadow: Material
  private pack: Series | null = null

  /** `sheet`: dove si stampa la confezione che si sta mostrando. Uno strato solo, che si riscrive ogni volta. */
  constructor(level: Level, reflections: Texture, private readonly sheet: Layers) {
    this.wardrobe = new Wardrobe(level, this.palette)
    this.light = new Light(level)
    this.opaque = this.wardrobe.opaque(STILL)
    this.glass = this.wardrobe.glass(STILL)
    this.shadow = this.wardrobe.shadow(STILL)
    this.paper = this.wardrobe.opaque(SERIES, sheet.texture)
    this.paperShadow = this.wardrobe.shadow(SERIES)
    reflectIn(this.scene, reflections)
    this.scene.add(this.light.group, this.smudge.mesh, this.packs)
  }

  /** Mette un arredo al posto di ciò che c'era, con le ante chiuse, e ci porta davanti l'occhio. */
  show({ zones, near }: Model, company: Company, distance: number): void { this.put(zones, near, 0, (zone) => colorOf(zone, company), distance) }
  /** Un pezzo di muro, visto dalla sala, con le tinte di partenza. `false`: il pezzo non c'è. */
  showWall(pack: Pack, piece: CatalogId, company: Company): boolean {
    const form = wallPiece(pack, piece), { wall, outside, band, trim, frame } = buildingIn(company)
    // il fronte di un muro guarda fuori: si gira, e davanti resta la faccia di dentro
    if (form) this.put(pack.zones, form, Math.PI, (zone) => zoneColor(zone, { wall: outside, band, trim }, { wall, band, trim }, frame), WALLS_FROM)
    return !!form
  }
  private put(zones: readonly Zone[], form: Form, turn: number, paint: (zone: Zone) => string, distance: number): void {
    this.clear()
    const colors = this.palette.add(zones, paint), points = pointsOf(form, 1, 1, 1).map((point) => point.applyAxisAngle(UPWARDS, turn))
    this.palette.remove(colors)
    for (const kind of ['opaque', 'glass'] as const) {
      const shape = form[kind], merged = shape && merge([{ shape, x: 0, y: 0, z: 0, turn, colors, thing: 0 }])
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
    const { min, max } = new Box3().setFromPoints(points)
    this.stand(points, [new Vector3(min.x, 0, min.z), new Vector3(max.x, 0, min.z), new Vector3(max.x, 0, max.z), new Vector3(min.x, 0, max.z)], SOFT)
    this.aim(points, distance, SIDE)
  }
  /**
   * Una confezione, con la stampa che le fa `print`. Il suo lato più lungo diventa un metro: così ombre e distanze sono quelle degli arredi.
   * *Perché riempie il riquadro:* qui conta riconoscerla, non quanto è grande (AS-41).
   */
  showPack(model: Model, product: CatalogId, company: Company, print: Print): void { this.wrap(model, sizeOf(product), stretch(product), PACK_SIDE, company, print) }
  /** Un collo chiuso, con l'etichetta che gli fa `print`. Riempie il riquadro come una confezione, ma si guarda di tre quarti: è una scatola, e il nome sta su una faccia piana. */
  showCrate(model: Model, company: Company, print: Print): void { this.wrap(model, boxSize(model), [1, 1, 1], SIDE, company, print) }
  /** `size`: quanto è grande davvero. `fits`: di quanto si allarga la sua forma nelle tre misure. */
  private wrap({ zones, near, far }: Model, size: readonly number[], fits: readonly number[], side: number, { main, second }: Company, print: Print): void {
    this.clear()
    const larger = 1 / Math.max(...size), [width, depth, height] = fits.map((one) => one * larger)
    this.sheet.one(0, print)
    const colors = this.palette.add(zones, ({ start }) => (start === 'main' ? main : start === 'second' ? second : start)), points = pointsOf(near, width, height, depth)
    this.palette.remove(colors)
    this.pack = new Series(this.packs, near, far, this.paper, this.paperShadow)
    this.pack.add({ x: 0, y: 0, z: 0, turn: 0, width, height, depth, colors, label: 0 })
    this.pack.done()
    this.pack.show(true)
    this.stand(points, footOf(points), PACK_SOFT)
    // la confezione lascia un po' di vuoto intorno; la sua ombra può arrivare fino al bordo, perché lì non si vede già più
    const shade = footOf(points, PACK_SOFT)
    let distance = distanceFor({ width: 1, height: 1, depth: 1 })
    for (let i = 0; i < CLOSER; i++) {
      const { min, max } = this.aim(points, distance, side), ends = shade.map((point) => point.clone().project(this.eye))
      distance *= Math.max(Math.max(max.x - min.x, max.y - min.y) / 2 / (1 - AIR), ...ends.map(({ x, y }) => Math.max(Math.abs(x), Math.abs(y))))
    }
    this.aim(points, distance, side)
  }

  /** Mette la sua ombra sotto una cosa, che tocca terra lungo `foot`, e il sole intorno a lei. */
  private stand(points: Vector3[], foot: Vector3[], soft: number): void {
    const { min, max } = new Box3().setFromPoints(points)
    this.light.cover({ minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z }, 0.3)
    this.smudge.under(foot, soft)
  }
  /** L'occhio a quella distanza dal centro, `side` a destra del fronte. Dà dove cadeva la cosa nel riquadro, che va da −1 a 1, prima di metterla in mezzo. */
  private aim(points: Vector3[], distance: number, side: number): Box3 {
    const { eye } = this, away = distance * Math.cos(UP), { x, y, z } = new Box3().setFromPoints(points).getCenter(new Vector3())
    eye.position.set(x + Math.sin(side) * away, y + Math.sin(UP) * distance, z + Math.cos(side) * away)
    eye.lookAt(x, y, z)
    eye.clearViewOffset()
    eye.updateMatrixWorld()
    // da vicino la parte davanti sembra più grande, e il disegno verrebbe basso: si sposta il riquadro, non l'occhio, finché sta in mezzo. Si
    // guardano i punti del modello, non gli spigoli della sua scatola: una cassa in alto ha solo il cartello, e resterebbe bassa lo stesso
    const drawn = new Box3().setFromPoints(points.map((point) => point.clone().project(eye)))
    eye.setViewOffset(1, 1, (drawn.min.x + drawn.max.x) / 4, -(drawn.min.y + drawn.max.y) / 4, 1, 1)
    return drawn
  }
  private clear(): void {
    for (const mesh of this.meshes) { this.scene.remove(mesh); mesh.geometry.dispose() }
    this.meshes = []
    this.pack?.dispose()
    this.pack = null
  }
  dispose(): void {
    this.clear()
    for (const thing of [this.light, this.smudge, this.sheet, this.wardrobe, this.palette]) thing.dispose()
  }
}

/** Tutti i punti di una forma, ingrandita così nelle tre misure. */
function pointsOf({ opaque, glass }: Form, width: number, height: number, depth: number): Vector3[] {
  const size = new Vector3(width, height, depth)
  return [opaque, glass].flatMap((shape) => (shape ? Array.from({ length: shape.at.length / 3 }, (_, i) => new Vector3().fromArray(shape.at, i * 3).multiply(size)) : []))
}

/** Ciò che sta più in basso di così tocca terra, in metri; e in quante direzioni si cerca il punto più lontano. */
const LOW = 0.04, WAYS = 24
/** Il contorno di ciò che tocca terra, visto dall'alto e allargato di `more` metri. *Perché non tutta la cosa:* un vasetto è largo sopra e stretto sotto. */
function footOf(points: readonly Vector3[], more = 0): Vector3[] {
  const low = points.filter(({ y }) => y < LOW).map(({ x, z }) => new Vector3(x, 0, z))
  const ways = Array.from({ length: WAYS }, (_, i) => new Vector3(Math.cos((i / WAYS) * Math.PI * 2), 0, Math.sin((i / WAYS) * Math.PI * 2)))
  return ways.map((way) => low.reduce((far, point) => (point.dot(way) > far.dot(way) ? point : far)).clone().addScaledVector(way, more))
}

/** Quanto è scura l'ombra per terra, e quanti punti ha per metro. */
const DARK = 0.42, FINE = 64

/** L'ombra dove una cosa tocca terra: senza, sembra sospesa. */
class Smudge {
  readonly mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
  private readonly canvas = document.createElement('canvas')

  /** `foot`: il contorno di ciò che tocca terra. `soft`: quanto sfuma, in metri. */
  under(foot: Vector3[], soft: number): void {
    const { min, max } = new Box3().setFromPoints(foot), { mesh, canvas } = this, wide = max.x - min.x + soft * 2, deep = max.z - min.z + soft * 2, pen = canvas.getContext('2d')
    canvas.width = Math.round(wide * FINE)
    canvas.height = Math.round(deep * FINE)
    if (pen) {
      // si disegna fuori dalla tela, e dentro cade solo l'ombra
      pen.shadowColor = `rgb(16 53 54 / ${DARK})`
      pen.shadowBlur = soft * FINE
      pen.shadowOffsetX = canvas.width * 2
      pen.beginPath()
      for (const { x, z } of foot) pen.lineTo((x - min.x + soft) * FINE - canvas.width * 2, (z - min.z + soft) * FINE)
      pen.fill()
    }
    mesh.material.map?.dispose()
    mesh.material.map = new CanvasTexture(canvas)
    mesh.material.map.colorSpace = SRGBColorSpace
    mesh.material.needsUpdate = true
    mesh.scale.set(wide, 1, deep)
    mesh.position.set((min.x + max.x) / 2, 0, (min.z + max.z) / 2)
  }
  dispose(): void { this.mesh.material.map?.dispose(); this.mesh.material.dispose(); this.mesh.geometry.dispose() }
}
