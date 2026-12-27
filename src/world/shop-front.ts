// Le insegne sulla facciata (docs/progetto/9-aspetto.md, AS-42 e AS-44; docs/tecnica/negozio-3d.md, 5.1): una sopra ogni ingresso. Quando il
// muro si abbassa, l'insegna si abbassa con lui e si sposta di lato: ferma sopra la porta, la gente le passerebbe attraverso.
import { Group } from 'three'
import { getStructure } from '../catalog'
import type { Edge } from '../shared/basics'
import { cellNumber } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import type { Language } from '../text'
import { LOW } from './building'
import { ease } from './camera'
import type { Company } from './furniture'
import { edgeKey, edgesOf, onGrid } from './grid'
import { WALL } from './plain'
import type { ShopCopy } from './shop-copy'
import type { ShopSign, SignSpot } from './shop-sign'
import { PANEL } from './shop-sign'
import type { StatePlate } from './state-plate'
import { PLATE } from './state-plate'
import type { SideNumber } from './walls'
import { OUT, WallMap } from './walls'

/** In metri: il filo d'aria fra l'insegna e il muro; quanto muro si vede fra una porta e l'insegna abbassata, o fra due insegne. */
const AIR = 0.004, BESIDE = 0.25
/** Quanto muro si vede, con il muro abbassato, fra l'insegna e la sua targhetta. */
const APART = 0.15
/** Più piccola di così non si leggerebbe: con il muro abbassato, allora, non c'è. */
const SMALLEST = 0.35

/** Dove sta una cosa appesa alla facciata con il suo muro alto, e dove con il muro abbassato. */
export interface Hung { readonly raised: SignSpot; readonly lowered: SignSpot }
/** Il posto di un'insegna, e quello della sua targhetta (AS-49), di cui si dà il mezzo. */
export interface SignPlace extends Hung { readonly side: SideNumber; readonly plate: Hung }

/** Un tratto di muro, in metri da ovest o da nord. */
type Span = readonly [from: number, to: number]
/** Un muro dritto visto da fuori, con almeno un ingresso. */
interface Facade {
  readonly side: SideNumber
  /** Corre da ovest a est; altrimenti da nord a sud. */
  readonly along: boolean
  readonly line: number
  readonly wall: Span
  readonly entrances: Span[]
  /** Dove non c'è nessuna porta. */
  readonly closed: readonly Span[]
}

/** Una porta fra una sala e l'esterno (CO-13). Quella sullo scarico è un portone: l'insegna non ci va. */
function isEntrance({ rooms, uses }: Pick<StructureLook, 'rooms' | 'uses'>, edges: readonly Edge[]): boolean {
  const found = new Set(edges.flatMap(({ col, row, floor, side }) => [{ col, row, floor }, side === 'north' ? { col, row: row - 1, floor } : { col: col - 1, row, floor }]).map((cell) => {
    const room = onGrid(cell) ? rooms[cell.floor][cellNumber({ ...cell, floor: 0 })] : 0
    return room ? uses[room - 1] : 'outside'
  }))
  return found.size === 2 && found.has('sales') && found.has('outside')
}

function facadesOf(structure: StructureLook, floor: number): Facade[] {
  const walls = new WallMap(structure), doors = structure.edges.filter(({ edge, opens }) => opens && edge.floor === floor).map(({ edge, piece }) => edgesOf(edge, getStructure(piece).width))
  const opening = new Set(doors.flat().map(edgeKey)), found = new Map<string, Facade>()
  for (const edges of doors) {
    const [door] = edges, side = walls.at(door)?.side
    if (side === undefined || !isEntrance(structure, edges)) continue
    const along = door.side === 'north', [outX, outZ] = OUT[side as 0]
    /** Il pezzo di muro che comincia a tanti metri da ovest, o da nord; e quello che gli arriva addosso da fuori, dove il muro gira. */
    const at = (from: number): Edge => (along ? { ...door, col: from + 1 } : { ...door, row: from + 1 })
    const across = (from: number): Edge => (along ? { ...door, col: from + 1, row: door.row + Math.min(0, outZ), side: 'west' } : { ...door, row: from + 1, col: door.col + Math.min(0, outX), side: 'north' })
    const start = along ? door.col - 1 : door.row - 1, line = along ? door.row - 1 : door.col - 1
    let first = start, last = start + edges.length
    while (walls.at(at(first - 1))?.side === side) first--
    while (walls.at(at(last))?.side === side) last++
    const key = `${side} ${line} ${first}`, wall: Span = [first + (walls.at(across(first))?.into[1] ?? 0), last - (walls.at(across(last))?.into[0] ?? 0)], closed: Span[] = []
    for (let from = first; from < last; from++) {
      if (opening.has(edgeKey(at(from)))) continue
      let to = from + 1
      while (to < last && !opening.has(edgeKey(at(to)))) to++
      closed.push([from === first ? wall[0] : from + BESIDE, to === last ? wall[1] : to - BESIDE])
      from = to
    }
    const facade = found.get(key) ?? { side, along, line, wall, entrances: [], closed }
    facade.entrances.push([start, start + edges.length])
    found.set(key, facade)
  }
  return [...found.values()]
}

/** Un'insegna lungo il suo muro: il mezzo, e quanto è grande rispetto a quella intera. */
interface Along { readonly middle: number; readonly size: number }

/** Il posto di ogni insegna di un piano. `wide`: quanto è larga l'insegna intera, in metri. */
export function signPlaces(structure: StructureLook, floor: number, wide: number): SignPlace[] {
  /** Una cosa larga così dentro un tratto di muro, il più vicino possibile a un punto. Se non ci sta, si rimpicciolisce tutta (AS-45). */
  const within = ([from, to]: Span, point: number, long: number): Along => {
    const size = Math.max(0, Math.min(1, (to - from) / long)), half = (long * size) / 2
    return { middle: Math.min(Math.max(point, from + half), to - half), size }
  }
  const spanOf = ({ middle, size }: Along, long: number): Span => [middle - (long * size) / 2, middle + (long * size) / 2]
  // con il muro basso l'insegna e la sua targhetta vanno insieme
  const both = wide + APART + PLATE.wide
  return facadesOf(structure, floor).flatMap(({ side, along, line, wall, entrances, closed }) => {
    // due ingressi così vicini che le loro insegne si toccherebbero ne hanno una sola, in mezzo
    const doors = entrances.toSorted(([a], [b]) => a - b), over = (): Along[] => doors.map(([from, to]) => within(wall, (from + to) / 2, wide))
    let above = over()
    for (let i = 1; i < doors.length;) {
      if (spanOf(above[i], wide)[0] - spanOf(above[i - 1], wide)[1] >= BESIDE) { i++; continue }
      doors.splice(i - 1, 2, [doors[i - 1][0], doors[i][1]])
      above = over()
      i = 1
    }

    /** `low`: la quota del punto che si dà. `out`: quanto il suo mezzo sta in fuori dal muro. */
    const spot = ({ middle, size }: Along, low: number, out: number): SignSpot => {
      const [outX, outZ] = OUT[side as 0], away = WALL.thick + AIR + out
      return { x: along ? middle : line + outX * away, y: low, z: along ? line + outZ * away : middle, turn: Math.atan2(outX, outZ), size }
    }
    /** `high`: a che altezza sta il mezzo del pannello. */
    const sign = (at: Along, high: number): SignSpot => spot(at, high - (PANEL.high * at.size) / 2, (PANEL.thick * at.size) / 2)
    // con il muro basso: il primo tratto senza porte da una parte o dall'altra, dove resta più grande; se è uguale, il più vicino. Ciò che
    // prende una non è più libero per le altre.
    let free = closed
    return above.map((raised, i) => {
      const door = (doors[i][0] + doors[i][1]) / 2, places = free.map((span) => within(span, raised.middle, both)).filter(({ size }) => size >= SMALLEST)
      const left = places.findLast(({ middle }) => middle <= raised.middle), right = places.find(({ middle }) => middle > raised.middle)
      const farther = left && right ? right.middle + left.middle - 2 * raised.middle : 0
      const lowered = right && (!left || right.size > left.size || (right.size === left.size && farther < 0)) ? right : left ?? { middle: raised.middle, size: 0 }
      const [start, end] = spanOf(lowered, both), { size } = lowered, toDoor = Math.sign(door - lowered.middle)
      free = free.flatMap(([from, to]): Span[] => (end < from || start > to ? [[from, to]] : [[from, start - BESIDE], [end + BESIDE, to]]))
      // la targhetta sta dalla parte della porta. Con il muro alto pende dall'insegna, a filo del suo davanti: più indietro, dall'alto, l'insegna
      // le coprirebbe il bordo
      const aside = (long: number): number => (toDoor * (both - long) * size) / 2, [first, last] = spanOf(raised, wide), high = WALL.high - PANEL.high / 2
      const plate = {
        raised: spot({ ...within([first, last], door, PLATE.wide), size: 1 }, high - (PANEL.high * raised.size + PLATE.high) / 2, PANEL.thick - PLATE.thick / 2),
        lowered: spot({ middle: lowered.middle + aside(PLATE.wide), size }, LOW / 2, (PLATE.thick * size) / 2),
      }
      return { side, raised: sign(raised, high), lowered: sign({ middle: lowered.middle - aside(wide), size }, LOW / 2), plate }
    })
  })
}

/** Dove sta mentre il suo muro è alto così: va da un posto all'altro insieme a lui, partendo e arrivando piano. */
export function spotAt({ raised, lowered }: Hung, high: number): SignSpot {
  const part = ease((high - LOW) / (WALL.high - LOW)), between = (from: number, to: number): number => from + (to - from) * part
  return { x: between(lowered.x, raised.x), y: between(lowered.y, raised.y), z: between(lowered.z, raised.z), turn: raised.turn, size: between(lowered.size, raised.size) }
}

export class ShopFront {
  readonly group = new Group()
  /** Le insegne, e quanto era alto il muro di ognuna l'ultima volta. */
  private places: readonly { readonly place: SignPlace; high: number }[] = []
  private fresh = true
  constructor(private readonly sign: ShopSign, private readonly plate: StatePlate) { this.group.add(sign.group, plate.group) }

  /** L'insegna com'è adesso, su ogni ingresso di un piano. */
  show({ name, symbol, structure }: Pick<ShopCopy, 'name' | 'symbol' | 'structure'>, company: Company, floor: number): void {
    this.sign.show(name, symbol, company)
    this.places = signPlaces(structure, floor, this.sign.wide).map((place) => ({ place, high: 0 }))
    this.fresh = true
  }
  /** Se il negozio è aperto, nella lingua di chi gioca (AS-49). */
  say({ state }: Pick<ShopCopy, 'state'>, language: Language): void { this.plate.say(state, language) }

  /** Segue i muri che salgono e scendono. `true`: un'insegna si è mossa, e con lei la sua ombra. */
  update(highAt: (side: SideNumber) => number): boolean {
    const { places } = this
    if (!this.fresh && places.every(({ place, high }) => highAt(place.side) === high)) return false
    this.fresh = false
    for (const one of places) one.high = highAt(one.place.side)
    this.sign.stand(places.map(({ place, high }) => spotAt(place, high)))
    this.plate.stand(places.map(({ place, high }) => spotAt(place.plate, high)))
    return true
  }
  dispose(): void { this.sign.dispose(); this.plate.dispose() }
}
