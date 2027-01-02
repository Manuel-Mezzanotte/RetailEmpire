// La merce (docs/tecnica/negozio-3d.md, 4.2): quella sui ripiani, i colli e ciò che si porta in mano. Le confezioni con la stessa forma si
// disegnano insieme; dove sta ogni pezzo lo dice `shelving.ts`.
import { Group } from 'three'
import type { Material } from 'three'
import index from '../../public/models/index.json'
import { SUPPLIES, getGoods, getShape, holds, measuresOf } from '../catalog'
import type { CatalogId, Cell, Slot } from '../shared/basics'
import type { FurnitureModel } from '../shared/catalog'
import type { DockCrate } from '../shared/frame'
import { NONE } from '../shared/frame'
import { berths } from './cargo'
import type { Company } from './furniture'
import type { Standing } from './grid'
import { Landing } from './landing'
import type { Layers } from './layers'
import type { Wardrobe } from './materials'
import type { Board, Model } from './model'
import { OPEN } from './model'
import type { Palette } from './palette'
import type { Level } from './quality'
import type { Copy } from './series'
import { SERIES, Series } from './series'
import { Shade } from './shade'
import type { Box } from './shaper'
import type { Shelving } from './shelving'
import { drawn, heapUp, leanOf, offBoard, onBoard, pileUp, shelve, shelveCrates } from './shelving'

/** I colori di un prodotto, e i suoi strati nelle due serie di etichette. */
export interface ProductLook { readonly main: string; readonly second: string; readonly layer: number }
/** Le buste delle casse (ME-111) hanno il disco del colore principale dell'azienda, come quelle di chi ha comprato. Il loro collo no. */
export function inShop<Look extends Company>(look: Look, product: CatalogId, crate: boolean, { main }: Company): Look {
  return !crate && isSupply(product) ? { ...look, second: main } : look
}
const isSupply = (product: CatalogId): boolean => SUPPLIES.some(({ id }) => id === product)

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

type Spot = Pick<Standing, 'x' | 'z' | 'turn'>
/** Ciò che sta fermo in un posto: su un ripiano, in un modulo del magazzino, allo scarico. */
interface Shelf {
  readonly product: CatalogId
  /** Si vedono i colli, non i pezzi. */
  readonly crate: boolean
  readonly at: Spot; readonly layout: Shelving
  units: number
  /** Quanti pezzi fa una cosa disegnata, e quante ce ne stanno in tutto. */
  readonly each: number; readonly capacity: number
}
/** Quante cose si vedono in un posto, con tanti pezzi. */
const shownIn = ({ layout, each, capacity }: Shelf, units: number): number => drawn(Math.ceil(units / each), capacity, layout.count)
/** Come comincia il nome di un posto nel cassone. */
const ABOARD = 'truck:'
/** Il fondo di un collo aperto è alto sette millimetri, meno dei segni a terra: senza alzarlo di tanto, l'anello del proprietario si vedrebbe dentro la scatola. */
const OVER_MARKS = 0.012
/** Un collo solo, a terra. */
const ALONE: Shelving = { scale: 1, spots: new Float32Array(4), count: 1 }
/** Un collo posato non è mai dritto: di quanto è girato in ogni posto dello scarico, in radianti. */
const LAID = [0.05, -0.04, 0.02, -0.05, 0.03, -0.02]
/**
 * Un pezzo fuori dai ripiani, che si muove: chi lo porta riscrive il suo posto a ogni fotogramma. `open`: è un collo aperto, con le falde alzate, e
 * dentro si vedono tanti pezzi.
 */
export interface Loose { readonly product: CatalogId; readonly crate: boolean; x: number; y: number; z: number; turn: number; scale: number; open?: number; lean?: number; toward?: number }
/** Il posto di un pezzo, in metri nel negozio, con quanto è ingrandito. `lean` e `toward`: di quanto pende con la sua asse, e da che parte. */
export interface GoodsSpot { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly scale: number; readonly lean?: number; readonly toward?: number; readonly board?: Board }

/** Dove prende le forme: di ognuna il modello, che c'è sempre, magari come scatola. */
export type ShapeOf = (key: string) => Model

export class Goods {
  readonly group = new Group()
  private readonly shelves = new Map<string, Shelf>()
  private readonly still = new Map<string, Series>()
  private readonly moving = new Map<string, Series>()
  private readonly rows = new Map<CatalogId, number>()
  private readonly loose = new Set<Loose>()
  /** Come stanno i pezzi di un prodotto dentro il suo collo aperto. */
  private readonly packed = new Map<CatalogId, Shelving>()
  private readonly stale = new Set<string>()
  private readonly high = new WeakMap<Model, number>()
  private readonly landing = new Landing()
  private readonly packs: Material
  private readonly crates: Material
  /** `null`: qui le ombre non ci sono. */
  private readonly shade: Shade | null

  /** `level`: se ci sono le ombre, e se si rifanno a ogni fotogramma. Dove si rifanno solo ogni tanto, ciò che si muove non ne fa. */
  constructor(
    private readonly shapeOf: ShapeOf, private readonly palette: Palette, wardrobe: Wardrobe, labels: { readonly packs: Layers; readonly crates: Layers },
    private readonly look: (product: CatalogId, crate: boolean) => ProductLook, private readonly level: Pick<Level, 'shadow' | 'always'>,
  ) {
    this.packs = wardrobe.opaque(SERIES, labels.packs.texture)
    this.crates = wardrobe.opaque(SERIES, labels.crates.texture)
    this.shade = level.shadow ? new Shade(this.group, this.packs, wardrobe.shadow(SERIES)) : null
  }

  /** Un ripiano com'è adesso: in magazzino si vedono colli, non pezzi. `arrives`: ciò che c'è in più è appena sceso dal camion. */
  put(slot: Slot, shelf: number, at: Standing, model: Model, product: CatalogId | null, units: number, entry: FurnitureModel, arrives = false): void {
    const key = `${slot}:${shelf}`
    if (!product) { this.clear(key); return }
    const crate = entry.category === 'stockroom', goods = getGoods(product), each = crate ? goods.crate : 1, capacity = Math.ceil(holds(entry, goods) / each)
    this.set(key, { product, crate, at, units, each, capacity }, () => layoutOf(model, shelf, product, crate, this.shapeOf(keyOf({ product, crate })), capacity), arrives)
  }
  /** I posti dello scarico: un collo l'uno, a terra in mezzo alla sua casella. */
  dock(crates: readonly (DockCrate | null)[], cells: readonly Cell[], arrives = false): void { cells.forEach((cell, i) => this.lay(i + 1, cell, crates[i] ?? null, arrives)) }
  /** Un posto dello scarico, da 1: come nei tratti, il suo arredo è `NONE`. Con zero pezzi il collo non c'è ancora, ma si sa dove andrà. */
  lay(place: number, { col, row }: Cell, crate: { readonly product: CatalogId | null; readonly units: number } | null, arrives = false): void {
    const key = `${NONE}:${place}`, product = crate?.product
    if (!product) { this.clear(key); return }
    const at = { x: col - 0.5, z: row - 0.5, turn: LAID[(place - 1) % LAID.length] }
    this.set(key, { product, crate: true, at, units: Math.min(1, crate.units), each: 1, capacity: 1 }, () => ALONE, arrives)
  }
  /**
   * I colli nel cassone del camion fermo, posto per posto; `null`: non si vedono. I primi `stay` restano, gli altri scendono adesso, l'ultimo per
   * primo. `many`: di quanti era il mucchio intero.
   */
  load(cargo: { readonly at: Spot; readonly board: Board; readonly all: readonly CatalogId[]; readonly stay: number; readonly many: number } | null): void {
    for (const key of [...this.shelves.keys()]) if (key.startsWith(ABOARD)) this.clear(key)
    if (!cargo) return
    const { at, board, all, stay, many } = cargo, spots = berths(board, all.map((product) => boxSize(this.shapeOf(keyOf({ product, crate: true })))[2]), many)
    spots.forEach(({ x, y, z, turn }, i) => {
      this.set(`${ABOARD}${i}`, { product: all[i], crate: true, at, units: 1, each: 1, capacity: 1 }, () => ({ scale: 1, spots: Float32Array.of(x, y, z, turn), count: 1 }), false)
    })
    for (let i = spots.length - 1; i >= stay; i--) this.landing.leave(`${ABOARD}${i}`)
  }
  private set(key: string, now: Omit<Shelf, 'layout'>, layout: () => Shelving, arrives: boolean): void {
    const before = this.shelves.get(key), same = !!before && before.product === now.product && before.crate === now.crate && before.capacity === now.capacity && sameSpot(before.at, now.at)
    if (!same) this.clear(key)
    const shelf = same ? before : { ...now, layout: layout() }, seen = same ? shownIn(before, before.units) : 0
    shelf.units = now.units
    this.shelves.set(key, shelf)
    this.stale.add(keyOf(shelf))
    if (arrives && now.crate) this.landing.add(key, seen, shownIn(shelf, now.units))
  }
  private clear(key: string): void {
    const before = this.shelves.get(key)
    if (before) this.stale.add(keyOf(before))
    this.shelves.delete(key)
    this.landing.forget(key)
  }
  remove(slot: Slot): void { for (const key of [...this.shelves.keys()]) if (key.startsWith(`${slot}:`)) this.clear(key) }

  /**
   * Il pezzo, o il collo, che sparisce o compare quando ci sono `units` pezzi: lì va la mano. In metri nel negozio, con quanto è ingrandito.
   * Allo scarico l'arredo è `NONE`, e il ripiano il posto.
   */
  spotOf(slot: Slot, shelf: number, units: number): GoodsSpot | null {
    const kept = this.shelves.get(`${slot}:${shelf}`)
    if (!kept?.layout.count) return null
    const { layout, at } = kept, i = Math.max(0, shownIn(kept, units) - 1)
    const [x, y, z, turn] = layout.spots.subarray(i * 4, i * 4 + 4), cos = Math.cos(at.turn), sin = Math.sin(at.turn), board = layout.on?.[i]
    return { x: at.x + x * cos + z * sin, y, z: at.z - x * sin + z * cos, turn: at.turn + turn, scale: layout.scale, ...(board && { board, ...leaning(board, at.turn) }) }
  }

  /** Quante cose si vedono su ogni ripiano di un arredo: finché è uguale, la sua merce occupa lo stesso spazio. */
  shownOn(slot: Slot, shelves: number): string {
    return Array.from({ length: shelves }, (_, i) => this.shelves.get(`${slot}:${i + 1}`)).map((shelf) => (shelf ? `${shelf.product} ${shownIn(shelf, shelf.units)}` : '')).join()
  }
  /** Lo spazio che occupa la merce di un arredo, asse per asse, nelle misure dell'arredo: per il suo contorno (6.3). */
  volumesOn(slot: Slot, { boards }: Model): Box[] {
    return boards.flatMap((board) => {
      const kept = this.shelves.get(`${slot}:${board.shelf}`)
      if (!kept) return []
      const { layout: { spots, scale, on }, product, crate } = kept, [width, depth, height] = (crate ? boxSize(this.shapeOf(keyOf(kept))) : sizeOf(product)).map((size) => size * scale)
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, low = Infinity, top = -Infinity
      for (let i = 0; i < shownIn(kept, kept.units); i++) {
        // su quest'asse, e non su quella sopra o sull'altro lato della gondola
        if (on?.[i] !== board) continue
        const [x, y, z] = offBoard(board, spots[i * 4], spots[i * 4 + 1], spots[i * 4 + 2])
        minX = Math.min(minX, x - width / 2); maxX = Math.max(maxX, x + width / 2); minZ = Math.min(minZ, z - depth / 2); maxZ = Math.max(maxZ, z + depth / 2)
        low = Math.min(low, y); top = Math.max(top, y + height)
      }
      return top > low ? [{ at: onBoard(board, (minX + maxX) / 2, low, (minZ + maxZ) / 2), size: [maxX - minX, top - low, maxZ - minZ], zone: 0, skip: ['bottom'], lean: leanOf(board) } as const] : []
    })
  }

  /** Un pezzo o un collo che si muove. Resta finché non si chiama `drop`. */
  carry(loose: Loose): Loose { this.loose.add(loose); return loose }
  drop(loose: Loose): void { this.loose.delete(loose) }
  /** Quanto è alto il collo di un prodotto, in metri: chi ne porta due li tiene uno sopra l'altro. */
  crateHigh(product: CatalogId): number {
    const box = this.shapeOf(`shapes/${crateFor(product)}`), high = this.high.get(box) ?? boxSize(box)[2]
    this.high.set(box, high)
    return high
  }

  /** Un fotogramma. `calm`: niente cresce (AS-107). `true`: ciò che sta fermo è cambiato, e le ombre sono da rifare. */
  update(near: boolean, seconds = 0, calm = false): boolean {
    const changed = this.stale.size > 0, { places, gone, settled } = this.landing.tick(seconds, calm)
    for (const place of gone) this.clear(place)
    for (const place of places) { const shelf = this.shelves.get(place); if (shelf) this.stale.add(keyOf(shelf)) }
    for (const key of this.stale) this.fill(key)
    this.stale.clear()
    for (const series of this.moving.values()) series.clear()
    for (const loose of this.loose) {
      const shown = loose.open === undefined ? loose : { ...loose, y: loose.y + OVER_MARKS }
      this.seriesFor(this.moving, loose).add(this.copy(shown, loose.crate))
      if (loose.open) this.inside(shown, loose.open)
    }
    for (const series of this.moving.values()) { series.done(); series.show(near); this.shade?.follow(series) }
    for (const series of this.still.values()) series.show(near)
    return changed || settled
  }

  /** I pezzi che si vedono in un collo aperto. */
  private inside({ product, x, y, z, turn, scale }: Loose, units: number): void {
    const capacity = getGoods(product).crate, before = this.packed.get(product), { scale: grown, spots, count } = before ?? layoutOf(this.shapeOf(keyOf({ product, crate: true, open: units })), 1, product, false, this.shapeOf(shapeKey(product)), capacity)
    if (!before) this.packed.set(product, { scale: grown, spots, count })
    const series = this.seriesFor(this.moving, { product, crate: false }), cos = Math.cos(turn) * scale, sin = Math.sin(turn) * scale
    for (let i = 0; i < drawn(units, capacity, count); i++) {
      const [atX, atY, atZ, turned] = spots.subarray(i * 4, i * 4 + 4)
      series.add(this.copy({ product, x: x + atX * cos + atZ * sin, y: y + atY * scale, z: z - atX * sin + atZ * cos, turn: turn + turned, scale: grown * scale }, false))
    }
  }
  private fill(key: string): void {
    let series = this.still.get(key)
    series?.clear()
    for (const [place, shelf] of this.shelves) {
      if (keyOf(shelf) !== key) continue
      const { product, crate, layout: { spots, scale, on }, at } = shelf, count = shownIn(shelf, shelf.units), cos = Math.cos(at.turn), sin = Math.sin(at.turn)
      series ??= this.seriesFor(this.still, shelf)
      for (let i = 0; i < count; i++) {
        const x = spots[i * 4], z = spots[i * 4 + 2], grown = scale * this.landing.sizeOf(place, i)
        if (grown > 0) series.add(this.copy({ product, x: at.x + x * cos + z * sin, y: spots[i * 4 + 1], z: at.z - x * sin + z * cos, turn: at.turn + spots[i * 4 + 3], scale: grown, ...leaning(on?.[i], at.turn) }, crate))
      }
    }
    if (!series) return
    series.done()
    this.shade?.follow(series)
  }
  private copy({ product, x, y, z, turn, scale, lean, toward }: Omit<Loose, 'crate'>, crate: boolean): Copy {
    const { layer } = this.look(product, crate), fits = crate ? [1, 1, 1] : stretch(product)
    return { x, y, z, turn, width: fits[0] * scale, depth: fits[1] * scale, height: fits[2] * scale, colors: this.rowOf(product, crate), label: layer, lean, toward }
  }
  private seriesFor(all: Map<string, Series>, thing: Thing): Series {
    const key = keyOf(thing), before = all.get(key)
    if (before) return before
    const model = this.shapeOf(key), series = new Series(this.group, model.near, model.far, thing.crate ? this.crates : this.packs, null)
    all.set(key, series)
    if (all === this.still || this.level.always) this.shade?.add(series, thing.crate ? boxSize(model) : shapeSize(thing.product))
    return series
  }
  /** Una riga di colori per prodotto; il collo ha zone sue, quindi una riga sua. */
  private rowOf(product: CatalogId, crate: boolean): number {
    const name = crate ? `${product} crate` : product, before = this.rows.get(name)
    if (before !== undefined) return before
    const { main, second } = this.look(product, crate), { zones } = this.shapeOf(keyOf({ product, crate }))
    const row = this.palette.add(zones, ({ start }) => (start === 'main' ? main : start === 'second' ? second : start))
    this.rows.set(name, row)
    return row
  }

  /** I colori dei prodotti sono cambiati: si riscrive solo la tabella. */
  repaint(): void {
    for (const [name, row] of this.rows) {
      const [product, crate] = name.split(' '), { main, second } = this.look(product, !!crate), { zones } = this.shapeOf(keyOf({ product, crate: !!crate }))
      this.palette.paint(row, zones, ({ start }) => (start === 'main' ? main : start === 'second' ? second : start))
    }
  }

  dispose(): void { for (const thing of [...this.still.values(), ...this.moving.values(), this.shade]) thing?.dispose() }
}

/** Chi ha un file fatto su misura, e quale (docs/tecnica/formati.md, 10). */
const OWN = index.products as Readonly<Record<CatalogId, string>>
/** La forma di un prodotto: il suo file su misura se ce l'ha, se no quello della sua forma. */
export const shapeKey = (product: CatalogId): string => (Object.hasOwn(OWN, product) ? OWN[product] : `shapes/${getGoods(product).shape}`)
/** Un pezzo o un collo; `open`, aperto. */
interface Thing { readonly product: CatalogId; readonly crate: boolean; readonly open?: number }
/** La forma di un pezzo, o del suo collo, chiuso o aperto. */
const keyOf = ({ product, crate, open }: Thing): string => (crate ? `shapes/${crateFor(product)}${open === undefined ? '' : OPEN}` : shapeKey(product))
/** Di quanto pende un pezzo con la sua asse, e da che parte guarda il suo arredo; niente se l'asse è dritta. */
const leaning = (board: Board | undefined, toward: number): { readonly lean?: number; readonly toward?: number } => (board?.lean ? { lean: leanOf(board), toward } : {})
const sameSpot = (a: Spot, b: Spot): boolean => a.x === b.x && a.z === b.z && a.turn === b.turn
/** Quanto è grande la forma di un prodotto com'è nel suo file, in metri. Un file su misura porta il nome del suo prodotto, ed è grande come lui. */
function shapeSize(product: CatalogId): readonly [width: number, depth: number, height: number] {
  const [, own] = shapeKey(product).split('--') as (string | undefined)[]
  if (own) return sizeOf(own)
  const [width, depth, height] = getShape(getGoods(product).shape).measures
  return [width / 1000, depth / 1000, height / 1000]
}
/** Di quanto la forma si adatta alle misure vere di un prodotto, senza ingrandirla. */
export function stretch(product: CatalogId): readonly [width: number, depth: number, height: number] {
  const real = sizeOf(product), [width, depth, height] = shapeSize(product)
  return [real[0] / width, real[1] / depth, real[2] / height]
}

/** Dove arriva la mano di chi sta davanti: il palmo destro, un po' di lato rispetto al centro della persona. */
const HAND = 0.26
function layoutOf(model: Model, shelf: number, product: CatalogId, crate: boolean, shape: Model, capacity: number): Shelving {
  const boards = model.boards.filter((board) => board.shelf === shelf), [width, depth, height] = crate ? boxSize(shape) : sizeOf(product)
  const stand = model.takes.find(({ boards: reached }) => !reached.length || reached.includes(shelf)), hand = (stand?.x ?? 0) + HAND * (boards[0]?.back ? -1 : 1)
  if (crate) return shelveCrates(boards, { width, depth, height }, capacity, hand)
  if (shape.lay) return heapUp(boards, { width, depth, height }, capacity, hand, shape.lay)
  return isSupply(product) ? pileUp(boards, { width, depth, height }) : shelve(boards, { width, depth, height, stacks: shape.stacks }, capacity, hand)
}
/** Le misure vere di una scatola, come `sizeOf`. Il nastro e l'etichetta, che sporgono di un filo, non contano. */
export function boxSize({ zones, near: { opaque } }: Model): readonly [width: number, depth: number, height: number] {
  const body = zones.findIndex(({ name }) => name === 'body')
  let width = 0, depth = 0, height = 0
  if (opaque) for (let i = 0; i < opaque.at.length / 3; i++) {
    if (body >= 0 && opaque.data[i * 4] !== body) continue
    width = Math.max(width, 2 * Math.abs(opaque.at[i * 3]))
    height = Math.max(height, opaque.at[i * 3 + 1])
    depth = Math.max(depth, 2 * Math.abs(opaque.at[i * 3 + 2]))
  }
  return [width, depth, height]
}
