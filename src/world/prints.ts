// Ciò che è stampato su tutta la merce (docs/tecnica/negozio-3d.md, 4.3): uno strato per prodotto, in due texture, le confezioni e i colli.
// Si disegna quando parte la partita, quando cambia la lingua e quando la scheda grafica riparte.
import type { WebGLRenderer } from 'three'
import { BUILT_PHASE, PRODUCTS, SUPPLIES, getGoods } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { PackSheets } from '../shared/symbols/pack-sheets'
import shop from '../shared/symbols/shop.json'
import type { Company } from './furniture'
import type { ProductLook, ShapeOf } from './goods'
import { crateFor, shapeKey } from './goods'
import { drawLabel, labelSize } from './labels'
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
    // finché i pittogrammi dei prodotti non ci sono, tutti hanno il cestino (docs/tecnica/modelli.md, 7)
    if (area) drawLabel(pen, { ...this.colors(product), text: getGoods(product).label[language], symbol: shop.basket, aspect: area.width / area.height, round: area.round }, size)
  }
}

export class Prints {
  readonly packs: Layers
  readonly crates: Layers
  private readonly press: Press

  constructor(gl: WebGLRenderer, level: Level, shapeOf: ShapeOf, sheets: PackSheets) {
    this.packs = new Layers(gl, level.label, GOODS.length)
    this.crates = new Layers(gl, ON_CRATES, GOODS.length)
    this.press = new Press(shapeOf, sheets)
  }

  /** I colori di un prodotto e il suo strato. */
  readonly look = (product: CatalogId): ProductLook => ({ ...this.press.colors(product), layer: LAYER.get(product) ?? 0 })

  draw(language: Settings['language']): void {
    this.packs.draw((pen, layer, size) => { this.press.pack(pen, GOODS[layer].id, language, size) })
    this.crates.draw((pen, layer, size) => { this.press.crate(pen, GOODS[layer].id, language, size) })
  }
  dispose(): void { this.packs.dispose(); this.crates.dispose() }
}
