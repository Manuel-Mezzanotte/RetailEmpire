// La merce (docs/tecnica/negozio-3d.md, 4.2): quella sui ripiani, i colli e ciò che si porta in mano. Le confezioni con la stessa forma si
// disegnano insieme; dove sta ogni pezzo lo dice `shelving.ts`.
import { Group } from 'three'
import type { Material } from 'three'
import { SUPPLIES, getGoods, getShape, measuresOf } from '../catalog'
import type { CatalogId, Slot } from '../shared/basics'
import type { Company } from './furniture'
import type { Standing } from './grid'
import type { Layers } from './layers'
import type { Wardrobe } from './materials'
import type { Model } from './model'
import type { Palette } from './palette'
import type { Copy } from './series'
import { SERIES, Series } from './series'
import type { Box } from './shaper'
import type { Shelving } from './shelving'
import { drawn, shelve } from './shelving'

/** I colori di un prodotto, e i suoi strati nelle due serie di etichette. */
export interface ProductLook { readonly main: string; readonly second: string; readonly layer: number }
/** Le buste delle casse (ME-111) hanno il disco del colore principale dell'azienda, come quelle di chi ha comprato. Il loro collo no. */
export function inShop<Look extends Company>(look: Look, product: CatalogId, crate: boolean, { main }: Company): Look {
  return !crate && SUPPLIES.some(({ id }) => id === product) ? { ...look, second: main } : look
}

/** In mano un pezzo è grande 1,4 volte il vero, ma il lato più lungo non passa i 30 centimetri. */
const IN_HAND = 1.4, LONGEST = 0.3

/** Le tre scatole dei colli, dall'ingombro di tutto il collo (modelli.md, 7). */
const CRATES = [{ upTo: 1000, key: 'crate-small' }, { upTo: 2000, key: 'crate-medium' }, { upTo: Infinity, key: 'crate-large' }] as const
export function crateFor(product: CatalogId): (typeof CRATES)[number]['key'] {
  const { size, crate } = getGoods(product)
  return CRATES.find(({ upTo }) => size * crate <= upTo)?.key ?? 'crate-large'
}

/** Le misure vere di un prodotto, in metri: larghezza, profondità, altezza. */
export function sizeOf(product: CatalogId): readonly [width: number, depth: number, height: number] {
  const [width, depth, height] = measuresOf(getGoods(product))
  return [width / 1000, depth / 1000, height / 1000]
}
/** Di quanto si ingrandisce un pezzo quando sta in mano. */
export function sizeInHand(product: CatalogId): number {
  const longest = Math.max(...sizeOf(product))
  return Math.max(1, Math.min(IN_HAND, LONGEST / longest))
}

interface Shelf { readonly product: CatalogId; readonly layout: Shelving; readonly at: Standing; units: number; readonly capacity: number }
/** Un pezzo fuori dai ripiani, che si muove: chi lo porta riscrive il suo posto a ogni fotogramma. */
export interface Loose { readonly product: CatalogId; readonly crate: boolean; x: number; y: number; z: number; turn: number; scale: number }

/** Dove prende le forme: di ognuna il modello, che c'è sempre, magari come scatola. */
export type ShapeOf = (key: string) => Model

export class Goods {
  readonly group = new Group()
  private readonly shelves = new Map<string, Shelf>()
  private readonly still = new Map<string, Series>()
  private readonly moving = new Map<string, Series>()
  private readonly rows = new Map<CatalogId, number>()
  private readonly loose = new Set<Loose>()
  private readonly stale = new Set<string>()
  private readonly packs: Material
  private readonly crates: Material
  private readonly shadow: Material

  /** `movingCasts`: anche ciò che si muove fa ombra. Dove le ombre si rifanno solo ogni tanto, no. */
  constructor(
    private readonly shapeOf: ShapeOf, private readonly palette: Palette, wardrobe: Wardrobe, labels: { readonly packs: Layers; readonly crates: Layers },
    private readonly look: (product: CatalogId, crate: boolean) => ProductLook, private readonly movingCasts: boolean,
  ) {
    this.packs = wardrobe.opaque(SERIES, labels.packs.texture)
    this.crates = wardrobe.opaque(SERIES, labels.crates.texture)
    this.shadow = wardrobe.shadow(SERIES)
  }

  /** Un ripiano com'è adesso. `space`: quanto ingombro tiene. */
  put(slot: Slot, shelf: number, at: Standing, model: Model, product: CatalogId | null, units: number, space: number): void {
    const key = `${slot}:${shelf}`, before = this.shelves.get(key)
    if (before) this.stale.add(shapeKey(before.product))
    if (!product) { this.shelves.delete(key); return }
    const capacity = Math.floor(space / getGoods(product).size + 1e-6)
    if (before && before.product === product && before.at === at && before.capacity === capacity) before.units = units
    else this.shelves.set(key, { product, at, capacity, units, layout: layoutOf(model, shelf, product, this.shapeOf(shapeKey(product)), capacity) })
    this.stale.add(shapeKey(product))
  }
  remove(slot: Slot): void {
    for (const [key, { product }] of this.shelves) if (key.startsWith(`${slot}:`)) { this.shelves.delete(key); this.stale.add(shapeKey(product)) }
  }

  /** Il pezzo che sparisce, o compare, quando ce ne sono `units`: lì va la mano. In metri nel negozio, con quanto è ingrandito. */
  spotOf(slot: Slot, shelf: number, units: number): { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly scale: number } | null {
    const kept = this.shelves.get(`${slot}:${shelf}`)
    if (!kept) return null
    const { layout, at } = kept, i = Math.max(0, drawn(units, kept.capacity, layout.count) - 1)
    if (!layout.count) return null
    const [x, y, z, turn] = layout.spots.subarray(i * 4, i * 4 + 4), cos = Math.cos(at.turn), sin = Math.sin(at.turn)
    return { x: at.x + x * cos + z * sin, y, z: at.z - x * sin + z * cos, turn: at.turn + turn, scale: layout.scale }
  }

  /** Quanti pezzi si vedono su ogni ripiano di un arredo: finché è uguale, la sua merce occupa lo stesso spazio. */
  shownOn(slot: Slot, shelves: number): string {
    return Array.from({ length: shelves }, (_, i) => this.shelves.get(`${slot}:${i + 1}`)).map((shelf) => (shelf ? `${shelf.product} ${drawn(shelf.units, shelf.capacity, shelf.layout.count)}` : '')).join()
  }
  /** Lo spazio che occupa la merce di un arredo, asse per asse, nelle misure dell'arredo: per il suo contorno (6.3). */
  volumesOn(slot: Slot, { boards }: Model): Box[] {
    return boards.flatMap((board) => {
      const kept = this.shelves.get(`${slot}:${board.shelf}`)
      if (!kept) return []
      const { layout: { spots, scale, count }, product, units, capacity } = kept, [width, depth, height] = sizeOf(product).map((size) => size * scale)
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, top = 0
      for (let i = 0; i < drawn(units, capacity, count); i++) {
        const [x, y, z] = spots.subarray(i * 4, i * 4 + 3)
        // su quest'asse, e non su quella sopra o sull'altro lato della gondola
        if (Math.abs(x - board.x) > board.width / 2 || Math.abs(z - board.z) > board.depth / 2 || y < board.y - 0.001 || y > board.y + board.clear) continue
        minX = Math.min(minX, x - width / 2); maxX = Math.max(maxX, x + width / 2); minZ = Math.min(minZ, z - depth / 2); maxZ = Math.max(maxZ, z + depth / 2)
        top = Math.max(top, y - board.y + height)
      }
      return top ? [{ at: [(minX + maxX) / 2, board.y, (minZ + maxZ) / 2], size: [maxX - minX, top, maxZ - minZ], zone: 0, skip: ['bottom'] } as const] : []
    })
  }

  /** Un pezzo o un collo che si muove. Resta finché non si chiama `drop`. */
  carry(loose: Loose): Loose { this.loose.add(loose); return loose }
  drop(loose: Loose): void { this.loose.delete(loose) }

  /** `true`: sui ripiani è cambiato qualcosa, e le ombre sono da rifare. */
  update(near: boolean): boolean {
    const changed = this.stale.size > 0
    for (const key of this.stale) this.fill(key)
    this.stale.clear()
    for (const series of this.moving.values()) series.clear()
    for (const loose of this.loose) {
      const key = loose.crate ? `shapes/${crateFor(loose.product)}` : shapeKey(loose.product)
      this.seriesFor(this.moving, key, loose.crate).add(this.copy(loose, loose.crate))
    }
    for (const series of this.moving.values()) { series.done(); series.show(near) }
    for (const series of this.still.values()) series.show(near)
    return changed
  }

  private fill(key: string): void {
    const series = this.seriesFor(this.still, key, false)
    series.clear()
    for (const { product, layout, at, units, capacity } of this.shelves.values()) {
      if (shapeKey(product) !== key) continue
      const count = drawn(units, capacity, layout.count), cos = Math.cos(at.turn), sin = Math.sin(at.turn), { spots, scale } = layout
      for (let i = 0; i < count; i++) {
        const x = spots[i * 4], z = spots[i * 4 + 2]
        series.add(this.copy({ product, x: at.x + x * cos + z * sin, y: spots[i * 4 + 1], z: at.z - x * sin + z * cos, turn: at.turn + spots[i * 4 + 3], scale }, false))
      }
    }
    series.done()
  }
  private copy({ product, x, y, z, turn, scale }: Omit<Loose, 'crate'>, crate: boolean): Copy {
    const { layer } = this.look(product, crate), fits = crate ? [1, 1, 1] : stretch(product)
    return { x, y, z, turn, width: fits[0] * scale, depth: fits[1] * scale, height: fits[2] * scale, colors: this.rowOf(product, crate), label: layer }
  }
  private seriesFor(all: Map<string, Series>, key: string, crate: boolean): Series {
    const before = all.get(key)
    if (before) return before
    const { near, far } = this.shapeOf(key), series = new Series(this.group, near, far, crate ? this.crates : this.packs, all === this.still || this.movingCasts ? this.shadow : null)
    all.set(key, series)
    return series
  }
  /** Una riga di colori per prodotto; il collo ha zone sue, quindi una riga sua. */
  private rowOf(product: CatalogId, crate: boolean): number {
    const name = crate ? `${product} crate` : product, before = this.rows.get(name)
    if (before !== undefined) return before
    const { main, second } = this.look(product, crate), { zones } = this.shapeOf(crate ? `shapes/${crateFor(product)}` : shapeKey(product))
    const row = this.palette.add(zones, ({ start }) => (start === 'main' ? main : start === 'second' ? second : start))
    this.rows.set(name, row)
    return row
  }

  /** I colori dei prodotti sono cambiati: si riscrive solo la tabella. */
  repaint(): void {
    for (const [name, row] of this.rows) {
      const [product, crate] = name.split(' '), { main, second } = this.look(product, !!crate), { zones } = this.shapeOf(crate ? `shapes/${crateFor(product)}` : shapeKey(product))
      this.palette.paint(row, zones, ({ start }) => (start === 'main' ? main : start === 'second' ? second : start))
    }
  }

  dispose(): void { for (const series of [...this.still.values(), ...this.moving.values()]) series.dispose() }
}

export const shapeKey = (product: CatalogId): string => `shapes/${getGoods(product).shape}`
/** Di quanto la forma si adatta alle misure vere di un prodotto, senza ingrandirla. */
export function stretch(product: CatalogId): readonly [width: number, depth: number, height: number] {
  const real = sizeOf(product), [width, depth, height] = getShape(getGoods(product).shape).measures
  return [real[0] / (width / 1000), real[1] / (depth / 1000), real[2] / (height / 1000)]
}

/** Dove arriva la mano di chi sta davanti: il palmo destro, un po' di lato rispetto al centro della persona. */
const HAND = 0.26
function layoutOf(model: Model, shelf: number, product: CatalogId, shape: Model, capacity: number): Shelving {
  const boards = model.boards.filter((board) => board.shelf === shelf), [width, depth, height] = sizeOf(product)
  const stand = model.takes.find(({ boards: reached }) => !reached.length || reached.includes(shelf)), front = boards[0]?.back ? -1 : 1
  return shelve(boards, { width, depth, height, stacks: shape.stacks }, capacity, (stand?.x ?? 0) + HAND * front)
}
