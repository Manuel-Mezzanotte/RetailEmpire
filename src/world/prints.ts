// Le etichette di tutta la merce (docs/tecnica/negozio-3d.md, 4.3): uno strato per prodotto, in due texture, le confezioni e i colli.
// Si disegnano quando parte la partita, quando cambia la lingua e quando la scheda grafica riparte.
import type { WebGLRenderer } from 'three'
import { BUILT_PHASE, PRODUCTS, getProduct } from '../catalog'
import type { CatalogId } from '../shared/basics'
import shop from '../shared/symbols/shop.json'
import type { ShapeOf } from './goods'
import { crateFor, shapeKey } from './goods'
import type { Label } from './labels'
import { drawLabel, labelSize } from './labels'
import { Layers } from './layers'
import { colorsOf } from './product-colors'
import type { Level } from './quality'
import type { Settings } from './stage'

/** I prodotti che si possono vedere: quelli delle fasi già costruite. */
const SOLD = PRODUCTS.filter(({ phase }) => phase <= BUILT_PHASE).map(({ id }) => id)
const LAYER = new Map(SOLD.map((product, layer) => [product, layer]))
/** Lato delle etichette dei colli, in punti: sempre uguale. */
const ON_CRATES = 128

/** Le forme che servono a disegnare qualunque prodotto: ci sono da subito, così un ripiano riassegnato non aspetta. */
export const SHAPES_SOLD: readonly string[] = [...new Set(SOLD.flatMap((product) => [shapeKey(product), `shapes/${crateFor(product)}`]))]

export class Prints {
  readonly packs: Layers
  readonly crates: Layers

  constructor(gl: WebGLRenderer, level: Level, private readonly shapeOf: ShapeOf) {
    this.packs = new Layers(gl, level.label, SOLD.length)
    this.crates = new Layers(gl, ON_CRATES, SOLD.length)
  }

  /** I colori di un prodotto e il suo strato. */
  readonly look = (product: CatalogId): { readonly main: string; readonly second: string; readonly layer: number } => ({ ...colorsOf(product), layer: LAYER.get(product) ?? 0 })

  draw(language: Settings['language']): void {
    const print = (layers: Layers, keyOf: (product: CatalogId) => string): void => layers.draw((pen, layer, size) => {
      const product = SOLD[layer], { opaque } = this.shapeOf(keyOf(product)).near, area = opaque && labelSize(opaque)
      if (area) drawLabel(pen, labelOf(product, language, area.width / area.height, area.round), size)
    })
    print(this.packs, shapeKey)
    print(this.crates, (product) => `shapes/${crateFor(product)}`)
  }
  dispose(): void { this.packs.dispose(); this.crates.dispose() }
}

function labelOf(product: CatalogId, language: Settings['language'], aspect: number, round: boolean): Label {
  // finché i pittogrammi dei prodotti non ci sono, tutti hanno il cestino (docs/tecnica/modelli.md, 7)
  return { ...colorsOf(product), text: getProduct(product).label[language], symbol: shop.basket, aspect, round }
}
