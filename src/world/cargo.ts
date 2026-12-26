// I colli a bordo del camion (ME-35; docs/tecnica/negozio-3d.md, 4.5): quale sta dove nel cassone, e quali stanno scendendo. Si vedono
// quando le porte sono aperte. Calcolo puro: li disegna `goods.ts`.
import type { CatalogId } from '../shared/basics'
import type { DockCrate } from '../shared/frame'
import type { Goods } from './goods'
import type { Board } from './model'
import type { Truck } from './truck'

/** Tre colli di fianco, anche se sono tutti dei più grandi. Quanto è profonda una fila, quanto sta dal bordo, di quanto è storto un collo. */
const COLUMNS = 3, DEEP = 0.41, EDGE = 0.03, CROOKED = 0.05
/** Quanti strati fanno tanti colli: quando sono pochi il mucchio è basso, e sta vicino alle porte. */
const layersFor = (many: number): number => (many <= COLUMNS ? 1 : many <= COLUMNS * 4 ? 2 : many <= COLUMNS * 9 ? 3 : 4)

/** Un posto nel cassone, nelle misure del camion: il centro della base di un collo, e di quanto è girato. */
export interface Berth { readonly x: number; readonly y: number; readonly z: number; readonly turn: number }
/**
 * Dove stanno i colli nel cassone, alti `highs`; `many`: di quanti era il mucchio intero. Il primo sta in fondo al mucchio e in basso, l'ultimo
 * in cima e verso le porte: togliendoli dall'ultimo nessuno resta sospeso, e ciò che rimane si vede. Quelli che non ci stanno non hanno posto.
 */
export function berths(board: Board, highs: readonly number[], many: number): Berth[] {
  const layers = layersFor(many), out = board.back ? -1 : 1, lines = Math.min(Math.ceil(many / (COLUMNS * layers)), Math.floor((board.depth - EDGE) / DEEP))
  return highs.slice(0, COLUMNS * layers * lines).map((_, i) => {
    const inLine = i % (COLUMNS * layers), line = lines - 1 - Math.floor(i / (COLUMNS * layers)), first = i - inLine
    // prima quello in mezzo, poi i due di lato
    const across = [0, 1, -1][inLine % COLUMNS]
    let under = 0
    for (let below = first + (inLine % COLUMNS); below < i; below += COLUMNS) under += highs[below]
    return { x: board.x + (across * board.width) / COLUMNS, y: board.y + under, z: board.z + out * (board.depth / 2 - EDGE - (line + 0.5) * DEEP), turn: (board.back ? Math.PI : 0) + CROOKED * (((i * 7919 + 31) % 97) / 48 - 1) }
  })
}

/**
 * Che cosa c'è adesso in ogni posto, sapendo che cosa c'era. I primi `stay` restano, gli altri scendono, cominciando dall'ultimo. Chi resta non
 * si muove, se non per prendere il posto di uno che scende da sotto. Alla partenza il primo a scendere è l'ultimo dell'elenco.
 */
export function restack(before: readonly CatalogId[], crates: readonly DockCrate[]): { readonly all: readonly CatalogId[]; readonly stay: number } {
  const missing = new Map<CatalogId, number>()
  for (const { product } of crates) missing.set(product, (missing.get(product) ?? 0) + 1)
  const take = (product: CatalogId): boolean => { const left = missing.get(product) ?? 0; missing.set(product, left - 1); return left > 0 }
  const kept = before.map(take), going = before.filter((_, i) => !kept[i])
  const added = crates.map(({ product }) => product).filter(take).reverse()
  const stay = crates.length, all: (CatalogId | null)[] = before.map((product, i) => (kept[i] && i < stay ? product : null)).slice(0, stay)
  const moved = [...before.filter((_, i) => kept[i] && i >= stay), ...added]
  for (let i = 0; i < stay; i++) all[i] ??= moved.shift() ?? null
  return { all: [...all.filter((product) => product !== null), ...going], stay }
}

export class Cargo {
  /** Posto per posto, prima chi resta e poi chi scende; e di quanti era il mucchio quando si è caricato. */
  private all: readonly CatalogId[] = []
  private stay = 0
  private many = 0
  private stale = true
  private isOpen = false

  constructor(private readonly goods: Pick<Goods, 'load'>, crates: readonly DockCrate[]) { this.told(crates) }

  /** Le regole hanno detto che cosa c'è a bordo. */
  told(crates: readonly DockCrate[]): void {
    const before = this.all.slice(0, this.stay), { all, stay } = restack(before, crates)
    if (stay > before.length) this.many = stay
    this.all = all
    this.stay = stay
    this.stale = true
  }
  /** Un fotogramma, dopo il camion. Con le porte chiuse dentro non si vede niente. */
  update({ now, hold }: Pick<Truck, 'now' | 'hold'>): void {
    const isOpen = !!now && !!hold && now.open > 0
    if (isOpen === this.isOpen && !(isOpen && this.stale)) return
    this.isOpen = isOpen
    if (!isOpen) { this.goods.load(null); return }
    this.stale = false
    this.goods.load({ at: { x: now.x, z: now.z, turn: now.turn }, board: hold, all: this.all, stay: this.stay, many: this.many })
  }
}
