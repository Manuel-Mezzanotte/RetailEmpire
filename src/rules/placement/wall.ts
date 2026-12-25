// Se un pezzo di muro può stare lì, e di che cosa prende il posto (CO-30, CO-32, CO-80, CO-128). Nella fase 1 sono i pezzi dei muri
// esterni; quelli che stanno dentro, come divisori e porte interne, arrivano con la 2.
import { getStructure } from '../../catalog'
import type { CatalogId, Cents, Edge } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { NOWHERE, cellsAcross, edgeNumber, edgesFrom } from '../plan/cells'
import { buildPlan, roomUse, type Plan, type WallPiece } from '../plan/plan'
import { backFor, isDoor } from '../plan/structure'
import { tooPoor } from './furniture'
import { closes, doorBlocked, trialOf } from './ways'

/** Il pezzo di muro che si ha in mano. Con `moving` si sposta quello che sta su quel bordo (CO-33). */
export interface WallInHand { readonly piece: CatalogId; readonly moving?: Edge }

const FULL_WALL: CatalogId = 'structure-wall'
/** I pezzi che vanno su un muro esterno (CO-127). */
const OUTER: readonly CatalogId[] = [
  FULL_WALL, 'structure-wall-with-window', 'structure-wall-with-large-window', 'structure-window', 'structure-door', 'structure-automatic-door',
]

/** Che cosa succede mettendolo lì. Si legge prima del clic (CO-128). */
export interface WallWork {
  /** I pezzi di cui prende il posto, anche solo in parte. */
  readonly covers: readonly WallPiece[]
  /** Che cosa si paga. Spostare è gratis (CO-33). */
  readonly price: Cents
  /** Che cosa torna, e torna prima di pagare: la metà di ciò che copre. */
  readonly back: Cents
  /** Tutti i pezzi di muro, a lavoro finito. */
  readonly edges: readonly WallPiece[]
}

export function checkWall(plan: Plan, item: WallInHand, edge: Edge, balance: Cents): Reason | null {
  const work = wallWork(plan, item, edge)
  if ('code' in work) return work
  const trial = trialOf(buildPlan({ ...plan.structure, edges: work.edges }, plan.furniture))
  if (!trial.doors.some(({ entrance }) => entrance)) return { code: 'wall.lastEntrance' }
  return doorBlocked(trial) ?? closes(trial) ?? tooPoor(work.price - work.back, balance)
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
