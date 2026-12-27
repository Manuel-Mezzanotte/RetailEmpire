// La facciata di «Nuova partita» (docs/progetto/8-schermate.md, SC-22; docs/tecnica/negozio-3d.md, 4.6): un muro con la porta e la sua insegna.
import type { Texture } from 'three'
import { CanvasTexture, PerspectiveCamera, SRGBColorSpace, Scene } from 'three'
import { UNPAINTED } from '../rules/placement'
import type { Edge } from '../shared/basics'
import { COLUMNS, ROWS, cellNumber } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import { Building, buildingIn } from './building'
import type { Company } from './furniture'
import { Ground } from './ground'
import { Light } from './light'
import { Wardrobe } from './materials'
import type { Library } from './models'
import { Palette } from './palette'
import { WALL } from './plain'
import type { Level } from './quality'
import { reflectIn } from './renderer'
import { PANEL, ShopSign } from './shop-sign'

/** Una porta in mezzo a un muro, sul marciapiede pubblico, in un isolato senza nient'altro. */
const DOOR: Edge = { col: 60, row: ROWS - 1, floor: 0, side: 'north' }, WING = 8, DEEP = 8
/** Il cielo, dall'alto fino all'orizzonte. */
const SKY = ['#c9deea', '#eef4f4'] as const
/** Il mezzo della porta, e la faccia esterna del muro. */
const MIDDLE = DOOR.col, OUTSIDE = DOOR.row - 1 + WALL.thick

function facade(): StructureLook {
  const rooms = new Uint16Array(COLUMNS * ROWS), edges: StructureLook['edges'][number][] = []
  const put = (col: number, row: number, piece = 'structure-wall'): void => { edges.push({ edge: { ...DOOR, col, row }, piece, opens: false, back: 0 }) }
  for (let col = DOOR.col - WING; col < DOOR.col + 2 + WING; col++) {
    for (let row = DOOR.row - DEEP; row < DOOR.row; row++) rooms[cellNumber({ col, row, floor: 0 })] = 1
    put(col, DOOR.row - DEEP)
    if (col !== DOOR.col && col !== DOOR.col + 1) put(col, DOOR.row)
  }
  put(DOOR.col, DOOR.row, 'structure-door')
  return { rooms: [rooms], uses: ['sales'], edges, floorTints: [new Uint8Array(COLUMNS * ROWS).fill(UNPAINTED)], wallTints: [], lots: [], dockCells: [], truckPath: [] }
}

/** L'ingresso di «Nuova partita» (SC-22), visto dalla strada un po' di lato: così si vede che l'insegna è in rilievo. */
export class Entrance {
  readonly scene = new Scene()
  readonly eye: PerspectiveCamera
  private readonly structure = facade()
  private readonly palette = new Palette()
  private readonly wardrobe: Wardrobe
  private readonly light: Light
  private readonly ground: Ground
  private readonly sign: ShopSign
  private readonly building: Building
  private readonly sky = shaded(SKY)

  constructor(level: Level, aspect: number, library: Library, private company: Company, reflections: Texture) {
    this.eye = new PerspectiveCamera(23, aspect, 1, 80)
    this.wardrobe = new Wardrobe(level, this.palette)
    this.light = new Light(level)
    this.ground = new Ground(level)
    this.building = new Building(library.building, this.palette, this.wardrobe, () => buildingIn(this.company))
    this.building.show(this.structure, 0)
    this.ground.show(this.structure, 0)
    this.light.cover({ minX: MIDDLE - PANEL.widest / 2, maxX: MIDDLE + PANEL.widest / 2, minZ: OUTSIDE - 1, maxZ: OUTSIDE + 1 }, 2)
    this.sign = new ShopSign(library.sign, this.palette, this.wardrobe)
    this.sign.stand([{ x: MIDDLE, y: WALL.high - PANEL.high, z: OUTSIDE + PANEL.thick / 2, turn: 0, size: 1 }])
    this.scene.background = this.sky
    reflectIn(this.scene, reflections)
    this.scene.add(this.light.group, this.ground.mesh, this.building.group, this.sign.group)
    this.eye.position.set(MIDDLE - 3.4, 1.75, OUTSIDE + 10.6)
    this.eye.lookAt(MIDDLE - 0.08, 1.9, OUTSIDE)
  }

  show(name: string, symbol: number, company: Company): void {
    if (company.main !== this.company.main || company.second !== this.company.second) {
      this.company = company
      this.building.show(this.structure, 0)
    }
    this.sign.show(name, symbol, company)
  }

  dispose(): void { for (const thing of [this.light, this.ground, this.building, this.sign, this.sky, this.wardrobe, this.palette]) thing.dispose() }
}

/** Una sfumatura dall'alto in basso. */
function shaded([top, bottom]: readonly [string, string]): CanvasTexture {
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')
  canvas.width = 2
  canvas.height = 256
  if (pen) {
    const fill = pen.createLinearGradient(0, 0, 0, canvas.height)
    fill.addColorStop(0, top)
    fill.addColorStop(1, bottom)
    pen.fillStyle = fill
    pen.fillRect(0, 0, canvas.width, canvas.height)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
