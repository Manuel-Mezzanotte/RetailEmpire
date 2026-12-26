// Le strade (docs/tecnica/regole.md, 8): una mappa per ogni meta, non una strada per ogni persona. Si parte dalla meta e ci si allarga
// all'indietro: ogni casella sa quanti passi mancano e da che parte andare.
import { ROAD_MAPS } from '../../catalog'
import type { Facing } from '../../shared/basics'
import { FACINGS, FLOOR_CELLS, SIDES, cellBeside } from './cells'
import type { Plan, Walkers } from './plan'

/** Il piano di una meta, visto da chi ci deve andare. Occupa 4 byte a casella. */
export interface RoadMap {
  /** La prima casella del piano. */
  readonly base: number
  /** Quanti passi mancano da ogni casella, più uno; 0: da lì non si arriva. */
  readonly reach: Uint16Array
  /** Da che parte andare: due bit per ognuna delle quattro direzioni con cui si arriva nella casella, e due per chi parte da fermo. */
  readonly ways: Uint16Array
}

/** La quinta risposta: chi parte da fermo, per cui come era girato non conta (PA-116). */
const STANDING = SIDES.length
const TWO_BITS = SIDES.length - 1

// Fogli di lavoro, usati da una mappa alla volta: rifarli costerebbe più del calcolo.
const queue = new Int32Array(FLOOR_CELLS)
/** Di ogni casella e di ogni lato: quante curve restano uscendo di lì per la strada più corta. −1: di lì la strada si allunga. */
const turns = new Int32Array(FLOOR_CELLS * SIDES.length)

/**
 * La mappa per arrivare alla più vicina di queste caselle, tutte dello stesso piano. Fra due ugualmente vicine sceglie lo stesso
 * confronto delle strade (PA-116).
 */
export function roadsTo(plan: Plan, goals: readonly number[], walkers: Walkers): RoadMap {
  const key = `${walkers} ${goals.join(' ')}`
  const known = plan.roads.get(key)
  if (known) return known
  const map = spread(plan, goals, walkers)
  // buttarne una non cambia mai una strada, solo il tempo: qui l'ordine della Map va bene
  if (plan.roads.size >= ROAD_MAPS) for (const oldest of plan.roads.keys()) { plan.roads.delete(oldest); break }
  plan.roads.set(key, map)
  return map
}

function spread(plan: Plan, goals: readonly number[], walkers: Walkers): RoadMap {
  const exits = plan.exits[walkers]
  const base = goals.length === 0 ? 0 : goals[0] - (goals[0] % FLOOR_CELLS)
  const reach = new Uint16Array(FLOOR_CELLS), ways = new Uint16Array(FLOOR_CELLS)
  let tail = 0
  for (const goal of goals) if (reach[goal - base] === 0) { reach[goal - base] = 1; queue[tail++] = goal - base }
  for (let head = 0; head < tail; head++) {
    const cell = queue[head]
    if (reach[cell] > 1) ways[cell] = answers(cell, exits[base + cell], reach)
    for (const side of FACINGS) {
      if ((exits[base + cell] & (1 << side)) === 0) continue
      const next = cellBeside(cell, side)
      if (reach[next] === 0) { reach[next] = reach[cell] + 1; queue[tail++] = next }
    }
  }
  return { base, reach, ways }
}

/**
 * Le cinque risposte di una casella. Quando tocca a lei, quelle più vicine alla meta sono già pronte. Si tiene la strada con meno
 * curve e, a parità, la direzione che viene prima: nord, est, sud, ovest (PA-116).
 */
function answers(cell: number, exits: number, reach: Uint16Array): number {
  const own = cell * SIDES.length
  for (const side of FACINGS) {
    const next = cellBeside(cell, side)
    let fewest = -1
    if ((exits & (1 << side)) !== 0 && reach[next] === reach[cell] - 1) {
      if (reach[next] === 1) fewest = 0
      else for (const after of FACINGS) {
        const rest = turns[next * SIDES.length + after]
        if (rest < 0) continue
        const all = rest + (after === side ? 0 : 1)
        if (fewest < 0 || all < fewest) fewest = all
      }
    }
    turns[own + side] = fewest
  }
  let packed = 0
  for (let heading = 0; heading <= STANDING; heading++) {
    let best = 0, fewest = -1
    for (const side of FACINGS) {
      if (turns[own + side] < 0) continue
      const all = turns[own + side] + (heading === STANDING || heading === side ? 0 : 1)
      if (fewest < 0 || all < fewest) { fewest = all; best = side }
    }
    packed |= best << (heading * 2)
  }
  return packed
}

/** Quante caselle mancano; `null` se da lì non si arriva. */
export function stepsFrom(map: RoadMap, cell: number): number | null {
  const reach = map.reach[cell - map.base] ?? 0
  return reach === 0 ? null : reach - 1
}
/** Da che parte andare, arrivando lì con la direzione `heading`, o partendo da fermi con `null`. */
export const wayFrom = (map: RoadMap, cell: number, heading: Facing | null): Facing =>
  ((map.ways[cell - map.base] >> ((heading ?? STANDING) * 2)) & TWO_BITS) as Facing

/** Tutta la strada, casella per casella, senza quella da cui si parte. Vuota se si è già arrivati, `null` se non si arriva. */
export function roadFrom(map: RoadMap, cell: number, heading: Facing | null): number[] | null {
  if (stepsFrom(map, cell) === null) return null
  const road: number[] = []
  for (let here = cell, way = heading; map.reach[here - map.base] > 1;) {
    way = wayFrom(map, here, way)
    here = cellBeside(here, way)
    road.push(here)
  }
  return road
}
/** Dove si arriva partendo da una casella, con la direzione `heading` o da fermi: se le mete sono tante, la più vicina. `null` se non si arriva. */
export function arrivalFrom(map: RoadMap, cell: number, heading: Facing | null = null): number | null {
  const road = roadFrom(map, cell, heading)
  return road && (road.at(-1) ?? cell)
}
