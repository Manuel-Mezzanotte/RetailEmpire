// Ciò che è stampato su tutta la merce (docs/tecnica/negozio-3d.md, 4.3): uno strato per prodotto, in due texture, le confezioni e i colli.
// Si disegna quando parte la partita, quando cambia la lingua e quando la scheda grafica riparte.
import type { WebGLRenderer } from 'three'
import { BUILT_PHASE, PRODUCTS, SUPPLIES, getGoods } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { PackSheets } from '../shared/symbols/pack-sheets'
import pictograms from '../shared/symbols/labels.json'
import shop from '../shared/symbols/shop.json'
import type { Company } from './furniture'
import type { ProductLook, ShapeOf } from './goods'
import { crateFor, shapeKey } from './goods'
import type { Cut } from './digits'
import { contrast, drawLabel, labelSize, symbolOn } from './labels'
import { Layers } from './layers'
import { drawSheet } from './pack-sheet'
import { colorsOf } from './product-colors'
import type { Level } from './quality'
import type { Settings } from './stage'

/** Ciò che si può vedere su un ripiano o in un collo, delle fasi già costruite: i prodotti, e le buste delle casse (ME-111). Ognuno ha il suo strato. */
const GOODS = [...PRODUCTS, ...SUPPLIES].filter(({ phase }) => phase <= BUILT_PHASE)
const LAYER = new Map(GOODS.map(({ id }, layer) => [id, layer]))
/** Lato delle etichette dei colli, in punti: sempre uguale. */
const ON_CRATES = 128

/** Le forme che servono a disegnare qualunque prodotto: ci sono da subito, così un ripiano riassegnato non aspetta. */
export const SHAPES_SOLD: readonly string[] = [...new Set(GOODS.flatMap(({ id }) => [shapeKey(id), `shapes/${crateFor(id)}`]))]

/** Un prodotto su un cartellino: il colore della riga; quanto è larga l'etichetta del suo collo rispetto a quanto è alta; dove stanno, nella texture dei colli, tutta l'etichetta e il solo pittogramma. */
export interface TagLook { readonly line: string; readonly aspect: number; readonly whole: Cut; readonly symbol: Cut }
/** Un colore così vicino al bianco su un cartellino non si vedrebbe: al suo posto c'è il secondo del prodotto. */
const FAINT = 1.25

/** Il pittogramma di un prodotto (modelli.md, 7): il suo, quello del suo gruppo di simili, quello del reparto. Finché non è disegnato c'è il cestino. */
export function pictogramOf(product: CatalogId): string {
  const { department, ...goods } = getGoods(product), drawn: Readonly<Record<string, string>> = pictograms, similar = 'data' in goods ? goods.data.similar : undefined
  const name = [product, similar, department].find((one) => one && Object.hasOwn(drawn, one))
  return name ? drawn[name] : shop.basket
}

/** Stampa un prodotto alla volta, in un quadrato di `size` punti: per il negozio, che li tiene tutti, e per le miniature (4.6). */
export class Press {
  constructor(private readonly shapeOf: ShapeOf, private readonly sheets: PackSheets) {}

  /** I colori di un prodotto. Il secondo, del tappo o del coperchio, lo decide chi ha disegnato la confezione. */
  colors(product: CatalogId): Company {
    const { main, second } = colorsOf(product), { packs } = this.sheets
    return { main, second: Object.hasOwn(packs, product) ? packs[product].second : second }
  }
  pack(pen: CanvasRenderingContext2D, product: CatalogId, language: Settings['language'], size: number): void {
    const { sheets } = this
    if (Object.hasOwn(sheets.packs, product)) drawSheet(pen, sheets, product, this.colors(product).main, getGoods(product).label[language], size)
    // chi non ha ancora il suo foglio porta la stessa etichetta del collo
    else this.simple(pen, product, shapeKey(product), language, size)
  }
  crate(pen: CanvasRenderingContext2D, product: CatalogId, language: Settings['language'], size: number): void { this.simple(pen, product, `shapes/${crateFor(product)}`, language, size) }

  /** L'etichetta semplice: colore, pittogramma, nome e fascia. */
  private simple(pen: CanvasRenderingContext2D, product: CatalogId, shape: string, language: Settings['language'], size: number): void {
    const { opaque } = this.shapeOf(shape).near, area = opaque && labelSize(opaque)
    if (area) drawLabel(pen, { ...this.colors(product), text: getGoods(product).label[language], symbol: pictogramOf(product), aspect: area.width / area.height, round: area.round }, size)
  }
}

export class Prints {
  readonly packs: Layers
  readonly crates: Layers
  private readonly press: Press

  constructor(gl: WebGLRenderer, level: Level, private readonly shapeOf: ShapeOf, sheets: PackSheets) {
    this.packs = new Layers(gl, level.label, GOODS.length)
    this.crates = new Layers(gl, ON_CRATES, GOODS.length)
    this.press = new Press(shapeOf, sheets)
  }

  /** I colori di un prodotto e il suo strato. */
  readonly look = (product: CatalogId): ProductLook => ({ ...this.press.colors(product), layer: LAYER.get(product) ?? 0 })

  private readonly tags = new Map<CatalogId, TagLook>()
  /** Un prodotto su un cartellino (AS-34, AS-37). */
  readonly tag = (product: CatalogId): TagLook => {
    const made = this.tags.get(product) ?? this.tagOf(product)
    this.tags.set(product, made)
    return made
  }
  private tagOf(product: CatalogId): TagLook {
    const { main, second, layer } = this.look(product), { opaque } = this.shapeOf(`shapes/${crateFor(product)}`).near, area = opaque && labelSize(opaque), aspect = area ? area.width / area.height : 1
    return { line: contrast(main, '#ffffff') < FAINT ? second : main, aspect, whole: { layer, x: 0.5, y: 0.5, halfX: 0.5, halfY: 0.5 }, symbol: { layer, ...symbolOn({ aspect, round: !!area?.round }) } }
  }

  draw(language: Settings['language']): void {
    this.packs.draw((pen, layer, size) => { this.press.pack(pen, GOODS[layer].id, language, size) })
    this.crates.draw((pen, layer, size) => { this.press.crate(pen, GOODS[layer].id, language, size) })
  }
  dispose(): void { this.packs.dispose(); this.crates.dispose() }
}
