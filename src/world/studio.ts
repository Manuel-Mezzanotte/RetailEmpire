// Le miniature (docs/tecnica/negozio-3d.md, 4.6): gli stessi modelli, gli stessi materiali e la stessa luce del negozio, disegnati su una
// tela fuori dalla pagina. Va anche senza una partita aperta: in «Nuova partita» c'è l'insegna (SC-22).
import type { Camera, Texture, WebGLRenderer } from 'three'
import { Color, PerspectiveCamera, Scene } from 'three'
import { FURNITURE, PRODUCTS, SUPPLIES } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { Portrait, Studio } from '../shared/world'
import { Entrance } from './entrance'
import type { Company } from './furniture'
import { companyOf } from './furniture'
import { crateFor, inShop, shapeKey } from './goods'
import { loadFonts } from './labels'
import { Layers } from './layers'
import type { PortraitStyle } from './miniatures'
import { createAddressBook } from './miniatures'
import type { ModelSource } from './model'
import { Library, siteModels } from './models'
import { fromNetwork } from './network'
import { Pedestal, distanceOf } from './pedestal'
import { Press } from './prints'
import type { Level } from './quality'
import { LEVELS } from './quality'
import { roomReflections, startCard } from './renderer'
import { Sitting } from './sitting'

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

/** Le misure, in punti: un riquadro del tablet, la pagina di un arredo, l'insegna, una persona dalla vita in su. Sugli schermi Retina servono il doppio dei punti della pagina. */
const SIZES = { tile: [512, 512], large: [768, 768], front: [1536, 1024], person: [384, 384] } as const
/** Lato di ciò che è stampato su una confezione, in punti. Nel negozio bastano 256: qui la si guarda molto più da vicino. */
const SHEET = 1024
type Size = keyof typeof SIZES

/**
 * WebP, e non JPEG. *Perché:* il JPEG si scrive in 15 ms invece di 55, ma il browser lo rimanda a quando ha tempo, e dopo l'ultima lettera del
 * nome a volte aspetta mezzo secondo. Safari non sa scrivere WebP, e dà un PNG: più pesante, ma resta nella memoria del computer.
 */
const FORMAT = 'image/webp', FINE = 0.9

const isFurniture: ReadonlySet<CatalogId> = new Set(FURNITURE.map(({ id }) => id)), isGoods: ReadonlySet<CatalogId> = new Set([...PRODUCTS, ...SUPPLIES].map(({ id }) => id))

const crateKey = (id: CatalogId): string => `shapes/${crateFor(id)}`

/** Il cavalletto: la tela, la scheda grafica e le scene. Nasce con la prima domanda, e se la scheda si ferma rinasce alla prossima. */
class Easel {
  private card: Card | null = null
  private closed = false
  private readonly library: Library
  constructor(models: ModelSource) { this.library = new Library(models, () => {}) }

  async make(what: Portrait, { main, second, large, language }: PortraitStyle): Promise<Blob> {
    const company = companyOf({ main, second })
    if ('front' in what) {
      await Promise.all([fromNetwork(loadFonts), this.library.want({ building: true, sign: true })])
      return this.ready().front(this.library, company, what)
    }
    if ('crate' in what) {
      await Promise.all([fromNetwork(loadFonts), this.library.want({ shapes: [crateKey(what.crate)], sheets: true })])
      return this.ready().crate(this.library, what.crate, language)
    }
    if ('person' in what) {
      await this.library.want({ people: true })
      return this.ready().person(this.library, what)
    }
    const size = large ? 'large' : 'tile', { model } = what
    if (isFurniture.has(model)) {
      await this.library.want({ furniture: [model] })
      return this.ready().furniture(this.library, company, model, size)
    }
    if (isGoods.has(model)) {
      await Promise.all([fromNetwork(loadFonts), this.library.want({ shapes: [shapeKey(model)], sheets: true })])
      return this.ready().pack(this.library, company, model, language, size)
    }
    await this.library.want({ building: true })
    return this.ready().wall(this.library, company, model, size)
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
  private pedestal: Pedestal | null = null
  private sitting: Sitting | null = null

  get lost(): boolean { return this.gl.getContext().isContextLost() }

  front(library: Library, company: Company, { front: name, symbol }: Extract<Portrait, { front: string }>): Promise<Blob> {
    const { scene, eye } = this.entrance ??= new Entrance(LEVEL, SIZES.front[0] / SIZES.front[1], library, company, this.reflections)
    this.entrance.show(name.trim(), symbol, company)
    return this.picture(scene, eye, 'front')
  }
  /** Un arredo da solo. Finché il suo modello non c'è, è la scatola grigia con il suo codice. */
  furniture(library: Library, company: Company, id: CatalogId, size: Size): Promise<Blob> {
    const pedestal = this.standing(), model = library.furniture(id)
    if (!model) throw new Error(`il modello di ${id} non è arrivato`)
    pedestal.show(model, company, distanceOf(id))
    return this.picture(pedestal.scene, pedestal.eye, size)
  }
  /** Un prodotto, o le buste delle casse: la stessa confezione che si vede sui ripiani, con il nome nella lingua di chi gioca. */
  pack(library: Library, company: Company, id: CatalogId, language: PortraitStyle['language'], size: Size): Promise<Blob> {
    const pedestal = this.standing(), press = new Press((key) => library.shape(key), library.sheets)
    pedestal.showPack(library.shape(shapeKey(id)), id, inShop(press.colors(id), id, false, company), (pen) => { press.pack(pen, id, language, SHEET) })
    return this.picture(pedestal.scene, pedestal.eye, size)
  }
  /** Il collo chiuso di un prodotto, come sta allo scarico: la stessa scatola, con la stessa etichetta. */
  crate(library: Library, id: CatalogId, language: PortraitStyle['language']): Promise<Blob> {
    const pedestal = this.standing(), press = new Press((key) => library.shape(key), library.sheets)
    pedestal.showCrate(library.shape(crateKey(id)), press.colors(id), (pen) => { press.crate(pen, id, language, SHEET) })
    return this.picture(pedestal.scene, pedestal.eye, 'tile')
  }
  /** Un pezzo di muro. Le altre voci di «Strutture» non hanno ancora la loro forma. */
  wall(library: Library, company: Company, id: CatalogId, size: Size): Promise<Blob> {
    const pedestal = this.standing()
    return pedestal.showWall(library.building, id, company) ? this.picture(pedestal.scene, pedestal.eye, size) : this.blank(company, size)
  }
  /** Una persona com'è nel negozio, dalla vita in su. */
  person({ people }: Library, what: Extract<Portrait, { member: number }>): Promise<Blob> {
    if (!people) throw new Error('il modello delle persone non è arrivato')
    const { scene, eye } = this.sitting ??= new Sitting(this.gl, LEVEL, this.reflections, people)
    this.sitting.show(what)
    return this.picture(scene, eye, 'person')
  }
  private standing(): Pedestal { return this.pedestal ??= new Pedestal(LEVEL, this.reflections, new Layers(this.gl, SHEET, 1)) }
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
    this.pedestal?.dispose()
    this.sitting?.dispose()
    this.reflections.dispose()
    this.gl.dispose()
    // senza, la scheda grafica resta occupata finché il browser non fa pulizia
    this.gl.forceContextLoss()
  }
}
