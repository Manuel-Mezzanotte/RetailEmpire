// Le strade del quaderno: PA-115, PA-116 e PA-124 rifatte da capo, senza guardare le mappe del gioco. Le caselle si contano dal lotto; le
// ultime due righe sono il marciapiede pubblico, largo quanto l'isolato.
import type { Facing } from '../../src/shared/basics'
import { BESIDE_CRATE, MODELS, WALKS, beside, cellsOf, letter, passes, type Cell, type Who, type Written } from './by-hand'

const WIDE = 120, SIZE = WIDE * 20, FIRST = 47
const numberOf = ([col, row]: Cell): number => (row - 1) * WIDE + col + FIRST
export const cellOf = (number: number): Cell => [(number % WIDE) - FIRST, Math.floor(number / WIDE) + 1]
const TO: readonly number[] = [-WIDE, 1, WIDE, -1], SIDES: readonly Facing[] = [0, 1, 2, 3]

/** Per ogni casella e ogni direzione, se da lì si passa, prima degli arredi: 1 sì, 0 no. */
const OPEN = Object.fromEntries((['customer', 'squad', 'goods'] as const).map((who) => {
  const stands = (cell: Cell): boolean => letter(cell) !== '' && WALKS[who].includes(letter(cell))
  return [who, Uint8Array.from({ length: SIZE * 4 }, (_, index) => {
    const cell = cellOf(index >> 2), next = beside(cell, index & 3)
    return stands(cell) && stands(next) && passes(cell, next, who) ? 1 : 0
  })]
})) as Readonly<Record<Who, Uint8Array>>

type Placed = Pick<Written, 'model' | 'spot'>

/** La pianta com'è adesso, con questi arredi. Se ne fa una nuova a ogni cambiamento. */
export class Roads {
  private readonly full: ReadonlySet<number>
  private readonly known = new Map<string, Int16Array>()
  constructor(pieces: readonly Placed[]) { this.full = new Set(pieces.flatMap(({ model, spot }) => cellsOf(model, spot).map(numberOf))) }

  /** Quanti passi mancano da ogni casella alla più vicina di queste; −1 se non ci si arriva. */
  private far(goals: readonly Cell[], who: Who): Int16Array {
    const key = `${who} ${goals.join(' ')}`, before = this.known.get(key)
    if (before) return before
    const far = new Int16Array(SIZE).fill(-1), line = goals.map(numberOf).filter((cell) => !this.full.has(cell))
    for (const cell of line) far[cell] = 0
    for (const cell of line) for (const side of SIDES) {
      const next = cell + TO[side]
      if (OPEN[who][cell * 4 + side] === 0 || far[next] >= 0 || this.full.has(next)) continue
      far[next] = far[cell] + 1
      line.push(next)
    }
    this.known.set(key, far)
    return far
  }

  /**
   * PA-116: la strada con meno caselle; fra quelle, con meno curve; e se sono ancora pari, nel primo punto in cui si dividono vince nord,
   * poi est, sud, ovest. `heading` è come sta già andando chi non si è fermato. Dà le direzioni, una per casella, o `null` se non si arriva.
   */
  route(from: Cell, goals: readonly Cell[], who: Who, heading: Facing | null = null): readonly Facing[] | null {
    const far = this.far(goals, who), curves = new Map<number, number>()
    const nearer = (cell: number, side: Facing): boolean => OPEN[who][cell * 4 + side] === 1 && far[cell + TO[side]] === far[cell] - 1
    const left = (cell: number, came: Facing | null): number => {
      if (far[cell] === 0) return 0
      const key = cell * 5 + (came ?? 4), before = curves.get(key)
      if (before !== undefined) return before
      const least = Math.min(...SIDES.filter((side) => nearer(cell, side)).map((side) => (came === null || came === side ? 0 : 1) + left(cell + TO[side], side)))
      curves.set(key, least)
      return least
    }
    let cell = numberOf(from), came = heading
    if (far[cell] < 0) return null
    const way: Facing[] = []
    while (far[cell] > 0) {
      const least = left(cell, came), side = SIDES.find((one) => nearer(cell, one) && (came === null || came === one ? 0 : 1) + left(cell + TO[one], one) === least)
      if (side === undefined) throw new Error('una strada che si perde')
      way.push(side)
      cell += TO[side]
      came = side
    }
    return way
  }
  /** In quale di queste caselle finisce la strada più corta, per chi parte da fermo; `null` se non ci si arriva. */
  end(from: Cell, goals: readonly Cell[], who: Who): Cell | null { return this.route(from, goals, who)?.reduce(beside, from) ?? null }
  /** Quante caselle a piedi fino alla più vicina di queste; infinite se non ci si arriva. */
  steps(from: Cell, goals: readonly Cell[], who: Who): number {
    const far = this.far(goals, who)[numberOf(from)]
    return far < 0 ? Infinity : far
  }

  private readonly stands = (cell: Cell): boolean => letter(cell) !== '' && WALKS.squad.includes(letter(cell)) && !this.full.has(numberOf(cell))
  /** ME-104: ognuno dei sei posti dello scarico, da 0, si usa solo dalle caselle che ha accanto. */
  besideCrate(spot: number): readonly Cell[] { return BESIDE_CRATE[spot].map((text) => text.split(',').map(Number) as [number, number]).filter(this.stands) }
  /** PA-124: da dove la squadra usa un ripiano, o un modulo. */
  before({ model, spot }: Placed, shelf: number): readonly Cell[] {
    const { shelves, staff, wide } = MODELS[model], each = shelves / staff.length, number = ((shelf - 1) % each) + 1
    const side = ((spot[2] + staff[Math.floor((shelf - 1) / each)]) % 4) as Facing, own = cellsOf(model, spot)
    // da sinistra per chi guarda quel lato: chi guarda verso nord ha a sinistra l'ovest, chi guarda verso est ha il nord
    const row = side === 2 || side === 3 ? own : [...own].reverse()
    const mine = each >= wide ? [row[Math.ceil(((2 * number - 1) * wide) / (2 * each)) - 1]] : row
    return mine.map((cell) => [cell, beside(cell, side)] as const).filter(([cell, next]) => this.stands(next) && passes(cell, next, 'squad')).map(([, next]) => next)
  }
  /** PA-117: per montare si va accanto, da qualunque lato, senza muri in mezzo. */
  around({ model, spot }: Placed): readonly Cell[] {
    return cellsOf(model, spot).flatMap((cell) => SIDES.map((side) => [cell, beside(cell, side)] as const)).filter(([cell, next]) => this.stands(next) && passes(cell, next, 'squad')).map(([, next]) => next)
  }
}
