// Le miniature (docs/tecnica/negozio-3d.md, 4.6): gli stessi modelli, gli stessi materiali e la stessa luce del negozio, disegnati su una
// tela fuori dalla pagina. Va anche senza una partita aperta: in «Nuova partita» c'è l'insegna (SC-22).
import type { Camera, Texture, WebGLRenderer } from 'three'
import { CanvasTexture, Color, PerspectiveCamera, SRGBColorSpace, Scene } from 'three'
import type { Edge } from '../shared/basics'
import { COLUMNS, ROWS, cellNumber } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Portrait, Studio } from '../shared/world'
import { Building, buildingIn } from './building'
import type { Company } from './furniture'
import { companyOf } from './furniture'
import { Ground } from './ground'
import { loadFonts } from './labels'
import { Light } from './light'
import { Wardrobe } from './materials'
import type { PortraitStyle } from './miniatures'
import { createAddressBook } from './miniatures'
import type { ModelSource } from './model'
import { Library, siteModels } from './models'
import { Palette } from './palette'
import { WALL } from './plain'
import type { Level } from './quality'
import { LEVELS } from './quality'
import { reflectIn, roomReflections, startCard } from './renderer'
import { PANEL, ShopSign } from './shop-sign'
import { UNPAINTED } from './things'

/** Le miniature. `models`: da dove vengono i modelli, se non sono quelli del gioco. */
export function createStudio({ models = siteModels() }: { readonly models?: ModelSource } = {}): Studio {
  const easel = new Easel(models), book = createAddressBook((what, how) => easel.make(what, how))
  return {
    draw: book.draw,
    close() {
      book.close()
      easel.close()
    },
  }
}

/** Un'immagine ferma si guarda da vicino: ha sempre la luce e i materiali di Alta. Le ombre coprono solo la scena, quindi basta una mappa piccola. */
const LEVEL: Level = { ...LEVELS.high, shadow: 2048 }

/** Le tre misure, in punti: un riquadro del tablet, la pagina di un arredo, l'insegna. Sugli schermi Retina servono il doppio dei punti della pagina. */
const SIZES = { tile: [512, 512], large: [768, 768], front: [1536, 1024] } as const
type Size = keyof typeof SIZES

/**
 * WebP, e non JPEG. *Perché:* il JPEG si scrive in 15 ms invece di 55, ma il browser lo rimanda a quando ha tempo, e dopo l'ultima lettera del
 * nome a volte aspetta mezzo secondo. Safari non sa scrivere WebP, e dà un PNG: più pesante, ma resta nella memoria del computer.
 */
const FORMAT = 'image/webp', FINE = 0.9

/** Il cavalletto: la tela, la scheda grafica e le scene. Nasce con la prima domanda, e se la scheda si ferma rinasce alla prossima. */
class Easel {
  private card: Card | null = null
  private closed = false
  private readonly library: Library
  constructor(models: ModelSource) { this.library = new Library(models, () => {}) }

  async make(what: Portrait, { main, second, large }: PortraitStyle): Promise<Blob> {
    const company = companyOf({ main, second })
    if ('front' in what) {
      await Promise.all([loadFonts(), this.library.want({ building: true })])
      return this.ready().front(this.library, company, what)
    }
    return this.ready().blank(company, large ? 'large' : 'tile')
  }
  private ready(): Card {
    // mentre si scaricava, la pagina può essersi chiusa: una scheda grafica occupata adesso non la libererebbe più nessuno
    if (this.closed) throw new Error('lo studio è chiuso')
    if (this.card?.lost) this.free()
    return this.card ??= new Card()
  }
  private free(): void {
    this.card?.dispose()
    this.card = null
  }
  close(): void {
    this.closed = true
    this.free()
  }
}

class Card {
  private readonly canvas = document.createElement('canvas')
  private readonly gl: WebGLRenderer = startCard(this.canvas, true)
  private readonly reflections: Texture = roomReflections(this.gl)
  private entrance: Entrance | null = null

  get lost(): boolean { return this.gl.getContext().isContextLost() }

  front(library: Library, company: Company, { front: name, symbol }: Extract<Portrait, { front: string }>): Promise<Blob> {
    const { scene, eye } = this.entrance ??= new Entrance(library, company, this.reflections)
    this.entrance.show(name.trim(), symbol, company)
    return this.picture(scene, eye, 'front')
  }
  /** Ciò che non ha ancora la sua miniatura: un riquadro del colore del negozio. */
  blank({ main }: Company, size: Size): Promise<Blob> {
    const scene = new Scene()
    scene.background = new Color(main)
    return this.picture(scene, new PerspectiveCamera(), size)
  }

  /** Disegna e fotografa: la tela si copia subito, prima che il browser la svuoti o che un'altra miniatura ci disegni sopra. */
  private picture(scene: Scene, eye: Camera, size: Size): Promise<Blob> {
    const { canvas, gl } = this, [width, height] = SIZES[size]
    if (canvas.width !== width || canvas.height !== height) gl.setSize(width, height, false)
    gl.shadowMap.enabled = gl.shadowMap.needsUpdate = true
    gl.render(scene, eye)
    return new Promise((done, fail) => canvas.toBlob((image) => {
      if (image && !this.lost) done(image)
      else fail(new Error('la miniatura non è riuscita'))
    }, FORMAT, FINE))
  }

  dispose(): void {
    this.entrance?.dispose()
    this.reflections.dispose()
    this.gl.dispose()
    // senza, la scheda grafica resta occupata finché il browser non fa pulizia
    this.gl.forceContextLoss()
  }
}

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
class Entrance {
  readonly scene = new Scene()
  readonly eye = new PerspectiveCamera(23, SIZES.front[0] / SIZES.front[1], 1, 80)
  private readonly structure = facade()
  private readonly palette = new Palette()
  private readonly wardrobe = new Wardrobe(LEVEL, this.palette)
  private readonly light = new Light(LEVEL)
  private readonly ground = new Ground(LEVEL)
  private readonly sign = new ShopSign()
  private readonly building: Building
  private readonly sky = shaded(SKY)

  constructor(library: Library, private company: Company, reflections: Texture) {
    this.building = new Building(library.building, this.palette, this.wardrobe, () => buildingIn(this.company))
    this.building.show(this.structure, 0)
    this.ground.show(this.structure, 0)
    this.light.cover({ minX: MIDDLE - PANEL.widest / 2, maxX: MIDDLE + PANEL.widest / 2, minZ: OUTSIDE - 1, maxZ: OUTSIDE + 1 }, 2)
    this.sign.group.position.set(MIDDLE, WALL.high - PANEL.high, OUTSIDE + PANEL.thick / 2)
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
