// Se un pezzo di muro può stare lì, e di che cosa prende il posto (CO-30, CO-32, CO-80, CO-128); e che cosa succede a toglierlo (CO-35).
// Nella fase 1 sono i pezzi dei muri esterni; quelli che stanno dentro, come divisori e porte interne, arrivano con la 2.
import { getFurniture, getStructure } from '../../catalog'
import type { CatalogId, Cents, Edge } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { NOWHERE, cellsAcross, edgeNumber, edgeOf, edgesFrom, opposite } from '../plan/cells'
import { named } from '../plan/names'
import { buildPlan, footprint, roomUse, type Placed, type Plan, type WallPiece } from '../plan/plan'
import { backFor, isDoor } from '../plan/structure'
import { tooPoor } from './furniture'
import { closes, doorBlocked, trialOf } from './ways'

/** Il pezzo di muro che si ha in mano. Con `moving` si sposta quello che sta su quel bordo (CO-33). */
export interface WallInHand { readonly piece: CatalogId; readonly moving?: Edge }

const FULL_WALL: CatalogId = 'structure-wall', CANOPY: CatalogId = 'entrance-canopy'
/** I pezzi che vanno su un muro esterno, nell'ordine di CO-127. */
export const OUTER: readonly CatalogId[] = [
  FULL_WALL, 'structure-wall-with-window', 'structure-wall-with-large-window', 'structure-window', 'structure-door', 'structure-automatic-door',
]

/** Che cosa succede mettendolo lì, o togliendo quello che c'è. Si legge prima del clic (CO-128, SC-45). */
export interface WallWork {
  /** I pezzi di cui prende il posto, anche solo in parte; o quello che si toglie. */
  readonly covers: readonly WallPiece[]
  /** Che cosa si paga. Spostare è gratis (CO-33). */
  readonly price: Cents
  /** Che cosa torna, e torna prima di pagare: l'80% di ciò che copre (CO-35). */
  readonly back: Cents
  /** Tutti i pezzi di muro, a lavoro finito. */
  readonly edges: readonly WallPiece[]
}

export function checkWall(plan: Plan, item: WallInHand, edge: Edge, balance: Cents): Reason | null {
  const work = wallWork(plan, item, edge)
  if ('code' in work) return work
  const moved = item.moving && plan.pieces.get(edgeNumber(item.moving))
  return hangsOn(plan, moved ? [...work.covers, moved] : work.covers) ?? whyNotAfter(plan, work) ?? tooPoor(work.price - work.back, balance)
}
/** «Demolisci» (SC-45): perché il pezzo che sta su quel bordo non si può togliere. Non si paga niente, quindi i soldi non contano. */
export function checkRemoval(plan: Plan, edge: Edge): Reason | null {
  const work = removalWork(plan, edge)
  return 'code' in work ? work : hangsOn(plan, work.covers) ?? whyNotAfter(plan, work)
}
/** Perché un pezzo non si può cambiare con un altro, o non si può spostare, qualunque sia il posto: è ciò che spegne i pulsanti della sua scheda. */
export function checkChange(plan: Plan, old: WallPiece): Reason | null { return OUTER.includes(old.piece) ? hangsOn(plan, [old]) : { code: 'impossible' } }
export function checkMoving(plan: Plan, old: WallPiece): Reason | null { return old.piece === FULL_WALL ? { code: 'impossible' } : checkChange(plan, old) }
/** Prima si toglie ciò che è appeso a uno di questi pezzi, e la pensilina sopra il suo ingresso (CO-31). Nella fase 1 non ce n'è ancora. */
function hangsOn({ furniture }: Plan, pieces: readonly WallPiece[]): Reason | null {
  const walls = new Set(pieces.flatMap(edgesOf).map(edgeNumber))
  const doorways = new Set(pieces.filter(({ opens }) => opens).flatMap(edgesOf).flatMap(cellsAcross))
  const hangs = ({ model, place }: Placed): boolean => {
    const cells = footprint(model, place)
    if (model === CANOPY) return cells.some((cell) => doorways.has(cell))
    // sta nella sua casella, e il muro è dietro di lui (CO-44)
    return getFurniture(model).stands === 'wall' && cells.some((cell) => walls.has(edgeNumber(edgeOf(cell, opposite(place.facing)))))
  }
  const first = furniture.find(hangs)
  return first ? { code: 'sell.holds', furniture: named(first) } : null
}
/** A lavoro finito resta un ingresso (CO-32), le porte sono libere (CO-48), e ognuno arriva dove deve (CO-51). */
function whyNotAfter(plan: Plan, { edges }: WallWork): Reason | null {
  const trial = trialOf(buildPlan({ ...plan.structure, edges }, plan.furniture))
  if (!trial.doors.some(({ entrance }) => entrance)) return { code: 'wall.lastEntrance' }
  return doorBlocked(trial) ?? closes(trial)
}

export function wallWork(plan: Plan, { piece, moving }: WallInHand, edge: Edge): WallWork | Reason {
  if (!OUTER.includes(piece) || !isEdge(edge)) return { code: 'impossible' }
  const moved = moving && plan.pieces.get(edgeNumber(moving))
  if (moving && moved?.piece !== piece) return { code: 'gone' }
  // un muro pieno non si sposta mai: segue la forma dell'edificio (CO-33)
  if (moved?.piece === FULL_WALL) return { code: 'impossible' }

  const { width, price } = getStructure(piece), place = edgesFrom(edge, width ?? 1)
  const walls = place.map((one) => outerWall(plan, one))
  if (walls[0] === null) return { code: 'wall.needsOuter' }
  if (walls.some((wall) => wall !== walls[0])) return { code: 'wall.tooShort' }

  // dove stava ciò che si sposta il muro si è già richiuso (CO-30)
  const before = moved ? [...plan.structure.edges.filter((other) => other !== moved), ...edgesOf(moved).map(fullWall)] : plan.structure.edges
  const taken = new Set(place.map(edgeNumber)), isTaken = (one: Edge): boolean => taken.has(edgeNumber(one))
  const covers = before.filter((other) => edgesOf(other).some(isTaken))
  if (covers.some((other) => other.piece === piece)) return { code: 'wall.same', piece }
  return {
    covers,
    price: moved ? 0 : price,
    back: covers.reduce((sum, other) => sum + other.back, 0),
    // se il vecchio era più largo, sui bordi che avanzano il muro si richiude (CO-128)
    edges: [
      ...before.filter((other) => !covers.includes(other)),
      ...covers.flatMap(edgesOf).filter((one) => !isTaken(one)).map(fullWall),
      { edge, piece, opens: isDoor(piece), back: moved?.back ?? backFor(price) },
    ],
  }
}

/** Quanto torna al massimo mettendo quel pezzo al posto di altri, dove adesso ci può stare: con pochi soldi si compra anche solo per cambiare (SO-14). */
export function bestTrade(plan: Plan, piece: CatalogId): Cents {
  const width = getStructure(piece).width ?? 1
  // un pezzo largo copre quel bordo anche cominciando prima
  const starts = ({ col, row, floor, side }: Edge): Edge[] => Array.from({ length: width }, (_, i) => (side === 'north' ? { col: col - i, row, floor, side } : { col, row: row - i, floor, side }))
  const trades = plan.structure.edges.filter(({ back }) => back > 0).flatMap(edgesOf).flatMap(starts).flatMap((edge) => {
    const work = wallWork(plan, { piece }, edge)
    return 'code' in work ? [] : [{ edge, back: work.back }]
  })
  return trades.sort((a, b) => b.back - a.back).find(({ edge }) => !checkWall(plan, { piece }, edge, Infinity))?.back ?? 0
}

/** Il pezzo che sta su quel bordo se ne va, tutto intero: il muro si richiude da solo, gratis (CO-30), e torna il suo 80% (CO-35). */
export function removalWork(plan: Plan, edge: Edge): WallWork | Reason {
  if (!isEdge(edge)) return { code: 'impossible' }
  const old = plan.pieces.get(edgeNumber(edge))
  if (!old) return { code: 'gone' }
  if (old.piece === FULL_WALL) return { code: 'wall.closesBuilding' }
  // un divisorio unisce due stanze, e una porta interna nella fase 1 non si può ricomprare
  if (!OUTER.includes(old.piece)) return { code: 'impossible' }
  return { covers: [old], price: 0, back: old.back, edges: [...plan.structure.edges.filter((other) => other !== old), ...edgesOf(old).map(fullWall)] }
}

/** I bordi che copre un pezzo. */
const edgesOf = ({ piece, edge }: WallPiece): readonly Edge[] => edgesFrom(edge, getStructure(piece).width ?? 1)
/** Il muro che si richiude da solo, gratis. */
const fullWall = (edge: Edge): WallPiece => ({ edge, piece: FULL_WALL, opens: false, back: 0 })

const isEdge = ({ col, row, floor, side }: Edge): boolean =>
  [col, row, floor].every((value) => Number.isSafeInteger(value)) && floor >= 0 && (side === 'north' || side === 'west')

/** Che cosa c'è dalle due parti di un muro esterno: dentro da una, all'aperto dall'altra. `null` se lì non ce n'è uno. */
function outerWall(plan: Plan, edge: Edge): string | null {
  const cells = cellsAcross(edge), rooms = cells.map((cell) => (cell === NOWHERE ? 0 : plan.rooms[cell] ?? 0))
  const [here, there] = cells.map((cell) => ['sales', 'back'].includes(roomUse(plan, cell)))
  return here === there ? null : rooms.join(' ')
}
