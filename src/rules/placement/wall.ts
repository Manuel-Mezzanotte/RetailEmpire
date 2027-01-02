// Se un pezzo di muro può stare lì, e di che cosa prende il posto (CO-30, CO-32, CO-80, CO-128); e che cosa succede a toglierlo (CO-35).
// Ci sono i pezzi dei muri esterni e quelli che stanno dentro. Questi dividono e uniscono le stanze (CO-27): a ogni lavoro si rifanno.
import { getFurniture, getStructure } from '../../catalog'
import type { CatalogId, Cents, Edge } from '../../shared/basics'
import type { IndoorUse } from '../../shared/commands'
import type { StructureLook } from '../../shared/frame'
import type { Reason } from '../../shared/reasons'
import { FLOOR_CELLS, NOWHERE, cellsAcross, edgeNumber, edgeOf, edgesFrom, opposite } from '../plan/cells'
import { named } from '../plan/names'
import { buildPlan, footprint, roomUse, type Placed, type Plan, type WallPiece } from '../plan/plan'
import { backFor, isDoor } from '../plan/structure'
import { tooPoor } from './furniture'
import { arrange, edgesOf } from './layout'
import { wrongRoom } from './rooms'
import { closes, doorBlocked, trialOf } from './ways'

/** Il pezzo di muro che si ha in mano. Con `moving` si sposta quello che sta su quel bordo (CO-33); `becomes`: che cosa diventano una sala e un retro che così si uniscono (CO-27). */
export interface WallInHand { readonly piece: CatalogId; readonly moving?: Edge; readonly becomes?: IndoorUse | null }

export const FULL_WALL: CatalogId = 'structure-wall', PARTITION: CatalogId = 'structure-partition'
const CANOPY: CatalogId = 'entrance-canopy'
/** I pezzi che vanno su un muro esterno, nell'ordine di CO-127. */
export const OUTER: readonly CatalogId[] = [
  FULL_WALL, 'structure-wall-with-window', 'structure-wall-with-large-window', 'structure-window', 'structure-door', 'structure-automatic-door',
]
/** Quelli che vanno dentro, nello stesso ordine. */
export const INNER: readonly CatalogId[] = [
  PARTITION, 'structure-partition-with-window', 'structure-low-wall', 'structure-glass-partition', 'structure-interior-door', 'structure-interior-double-door',
]
/** Tolti questi resta un varco (CO-27); tolta una porta o una finestra di dentro torna un divisorio (CO-30). 💡 */
const LEAVE_A_GAP: readonly CatalogId[] = [PARTITION, 'structure-low-wall', 'structure-glass-partition']
const INDOORS: readonly string[] = ['sales', 'back']

/** Che cosa succede mettendolo lì, o togliendo quello che c'è. Si legge prima del clic (CO-128, SC-45). */
export interface WallWork {
  /** I pezzi di cui prende il posto, anche solo in parte; o quello che si toglie. */
  readonly covers: readonly WallPiece[]
  /** Che cosa si paga. Spostare è gratis (CO-33). */
  readonly price: Cents
  /** Che cosa torna, e torna prima di pagare: l'80% di ciò che copre (CO-35). */
  readonly back: Cents
  /** L'edificio a lavoro finito: i pezzi di muro, e le stanze che ne vengono. */
  readonly structure: StructureLook
  /** Una sala e un retro diventano una stanza sola: prima si sceglie quale (CO-27). */
  readonly joins: boolean
}

/** `customers`: le caselle in cui ci sono dei clienti. Contano solo se una stanza cambia uso (CO-28). */
export function checkWall(plan: Plan, item: WallInHand, edge: Edge, balance: Cents, customers: readonly number[] = []): Reason | null {
  const moved = item.moving && plan.pieces.get(edgeNumber(item.moving))
  return either(item.becomes, (becomes) => wallWork(plan, { ...item, becomes }, edge), (work) =>
    hangsOn(plan, moved ? [...work.covers, moved] : work.covers) ?? whyNotAfter(plan, work.structure, plan.furniture, customers) ?? tooPoor(work.price - work.back, balance))
}
/** «Demolisci» (SC-45): perché il pezzo che sta su quel bordo non si può togliere. Non si paga niente, quindi i soldi non contano. */
export function checkRemoval(plan: Plan, edge: Edge, becomes: IndoorUse | null = null, customers: readonly number[] = []): Reason | null {
  return either(becomes, (one) => removalWork(plan, edge, one), (work) => hangsOn(plan, work.covers) ?? whyNotAfter(plan, work.structure, plan.furniture, customers))
}
/** Se una sala e un retro si uniscono e non si è ancora scelto che cosa diventano, c'è un motivo solo se non va bene nessuna delle due. */
function either(becomes: IndoorUse | null | undefined, workOf: (becomes: IndoorUse | null) => WallWork | Reason, why: (work: WallWork) => Reason | null): Reason | null {
  const work = workOf(becomes ?? null)
  if ('code' in work) return work
  if (!work.joins || becomes) return why(work)
  const [sales, back] = (['sales', 'back'] as const).map((use) => either(use, workOf, why))
  return sales && back ? sales : null
}
/** Perché un pezzo non si può cambiare con un altro, o non si può spostare, qualunque sia il posto: è ciò che spegne i pulsanti della sua scheda. */
export function checkChange(plan: Plan, old: WallPiece): Reason | null { return hangsOn(plan, [old]) }
export function checkMoving(plan: Plan, old: WallPiece): Reason | null { return old.piece === FULL_WALL ? { code: 'impossible' } : checkChange(plan, old) }
/** Prima si toglie ciò che è appeso a uno di questi pezzi, e la pensilina sopra il suo ingresso (CO-31). Nella fase 1 non ce n'è ancora. */
export function hangsOn({ furniture }: Plan, pieces: readonly WallPiece[]): Reason | null {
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
/** «Prima togli: Ingresso». Lo stesso pezzo è l'ingresso se dà sulla sala, e il portone se dà su un retro (CO-127). */
export function firstRemove(plan: Plan, old: WallPiece): Reason {
  const door = doorKind(plan, old)
  return { code: 'wall.first', piece: old.piece, ...(door ? { door } : {}) }
}
/** Una porta interna è solo una porta. */
export function doorKind(plan: Plan, { piece, edge }: WallPiece): 'entrance' | 'loading' | null {
  return !isDoor(piece) || !OUTER.includes(piece) ? null : cellsAcross(edge).some((cell) => roomUse(plan, cell) === 'sales') ? 'entrance' : 'loading'
}

/**
 * A lavoro finito ogni arredo può ancora stare dov'è (CO-28), resta un ingresso (CO-32), le porte sono libere (CO-48), e ognuno arriva dove deve
 * (CO-51). I clienti in una stanza che cambia uso si guardano per ultimi: sono l'unica cosa che passa da sola. 💡
 */
export function whyNotAfter(plan: Plan, structure: StructureLook, furniture: readonly Placed[], customers: readonly number[] = []): Reason | null {
  const after = buildPlan(structure, furniture), trial = trialOf(after)
  const changes = (cell: number): boolean => { const use = roomUse(after, cell), was = roomUse(plan, cell); return use !== was && INDOORS.includes(use) && INDOORS.includes(was) }
  const lost = furniture.find(({ model, place }) => { const cells = footprint(model, place); return cells.some(changes) && wrongRoom(after, model, place, cells) !== null })
  if (lost) return { code: 'room.cannotHold', use: roomUse(after, footprint(lost.model, lost.place)[0]) as IndoorUse, furniture: named(lost) }
  if (!trial.doors.some(({ entrance }) => entrance)) return { code: 'wall.lastEntrance' }
  return doorBlocked(trial) ?? closes(trial) ?? (customers.some(changes) ? { code: 'room.customers' } : null)
}

export function wallWork(plan: Plan, { piece, moving, becomes = null }: WallInHand, edge: Edge): WallWork | Reason {
  const isInner = INNER.includes(piece)
  if ((!isInner && !OUTER.includes(piece)) || !isEdge(edge)) return { code: 'impossible' }
  const moved = moving && plan.pieces.get(edgeNumber(moving))
  if (moving && moved?.piece !== piece) return { code: 'gone' }
  // un muro pieno non si sposta mai: segue la forma dell'edificio (CO-33)
  if (moved?.piece === FULL_WALL) return { code: 'impossible' }

  const { width, price } = getStructure(piece), place = edgesFrom(edge, width ?? 1)
  if (isInner) {
    if (!isInside(plan, place[0])) return { code: 'place.wrongRoom', needs: 'inside' }
    if (!place.every((one) => isInside(plan, one))) return { code: 'wall.tooShort' }
    // il primo comprato fra gli arredi che ci starebbero a cavallo (CO-80)
    const under = plan.furniture.find(({ model, place: its }) => { const cells = footprint(model, its); return place.some((one) => cellsAcross(one).every((cell) => cells.includes(cell))) })
    if (under) return { code: 'place.taken', by: named(under) }
  } else {
    const walls = place.map((one) => outerWall(plan, one))
    if (walls[0] === null) return { code: 'wall.needsOuter' }
    if (walls.some((wall) => wall !== walls[0])) return { code: 'wall.tooShort' }
  }

  // dove stava ciò che si sposta il muro si è già richiuso (CO-30)
  const before = moved ? [...plan.structure.edges.filter((other) => other !== moved), ...leaves(plan, moved)] : plan.structure.edges
  const taken = new Set(place.map(edgeNumber)), isTaken = (one: Edge): boolean => taken.has(edgeNumber(one))
  const covers = before.filter((other) => edgesOf(other).some(isTaken))
  if (covers.some((other) => other.piece === piece)) return { code: 'wall.same', piece }
  const made: WallPiece = { edge, piece, opens: isDoor(piece), back: moved?.back ?? backFor(price) }
  // se il vecchio era più largo, sui bordi che avanzano il muro si richiude (CO-128)
  const edges = [...before.filter((other) => !covers.includes(other)), ...covers.flatMap(edgesOf).filter((one) => !isTaken(one)).map((one) => wallOn(plan, one)), made]
  const { structure, joins } = after(plan, edges, isInner, becomes)
  if (isInner) {
    const split = edges.find((other) => isSplit(structure, other))
    // un pezzo largo dà su una stanza sola, da tutte e due le parti (CO-30); un ingresso interno sta fra due stanze (CO-127)
    if (split) return split === made ? { code: 'wall.tooShort' } : firstRemove(plan, split)
    if (place.length > 1 && roomsBeside(structure, edge)[0] === roomsBeside(structure, edge)[1]) return { code: 'wall.tooShort' }
  }
  return { covers, price: moved ? 0 : price, back: covers.reduce((sum, other) => sum + other.back, 0), structure, joins }
}
/** L'edificio con questi pezzi. Un lavoro sui muri esterni non tocca le stanze. */
const after = (plan: Plan, edges: readonly WallPiece[], isInner: boolean, becomes: IndoorUse | null): Pick<WallWork, 'structure' | 'joins'> =>
  (isInner ? arrange({ ...plan.structure, edges }, becomes) : { structure: { ...plan.structure, edges }, joins: false })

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
export function removalWork(plan: Plan, edge: Edge, becomes: IndoorUse | null = null): WallWork | Reason {
  if (!isEdge(edge)) return { code: 'impossible' }
  const old = plan.pieces.get(edgeNumber(edge))
  if (!old) return { code: 'gone' }
  if (old.piece === FULL_WALL) return { code: 'wall.closesBuilding' }
  return { covers: [old], price: 0, back: old.back, ...after(plan, [...plan.structure.edges.filter((other) => other !== old), ...leaves(plan, old)], INNER.includes(old.piece), becomes) }
}

/** Il muro che si richiude da solo, gratis: pieno verso l'esterno, un divisorio dentro (CO-30). */
const wallOn = (plan: Plan, edge: Edge): WallPiece => ({ edge, piece: isInside(plan, edge) ? PARTITION : FULL_WALL, opens: false, back: 0 })
/** Che cosa resta dove stava un pezzo che se ne va. */
const leaves = (plan: Plan, old: WallPiece): readonly WallPiece[] => (LEAVE_A_GAP.includes(old.piece) ? [] : edgesOf(old).map((edge) => wallOn(plan, edge)))
/** Se da tutte e due le parti di un bordo c'è l'edificio. */
const isInside = (plan: Plan, edge: Edge): boolean => cellsAcross(edge).every((cell) => INDOORS.includes(roomUse(plan, cell)))

/** Le stanze dalle due parti di un bordo; 0 fuori. */
const roomsBeside = ({ rooms }: StructureLook, edge: Edge): readonly [number, number] => {
  const [here, there] = cellsAcross(edge), on = (cell: number): number => (cell === NOWHERE ? 0 : rooms[Math.floor(cell / FLOOR_CELLS)]?.[cell % FLOOR_CELLS] ?? 0)
  return [on(here), on(there)]
}
/** Se un pezzo largo più di un bordo dà su due stanze dalla stessa parte (CO-30). */
function isSplit(structure: StructureLook, piece: WallPiece): boolean {
  const [first, ...rest] = edgesOf(piece).map((edge) => roomsBeside(structure, edge).join(' '))
  return rest.some((sides) => sides !== first)
}

const isEdge = ({ col, row, floor, side }: Edge): boolean =>
  [col, row, floor].every((value) => Number.isSafeInteger(value)) && floor >= 0 && (side === 'north' || side === 'west')

/** Che cosa c'è dalle due parti di un muro esterno: dentro da una, all'aperto dall'altra. `null` se lì non ce n'è uno. */
function outerWall(plan: Plan, edge: Edge): string | null {
  const cells = cellsAcross(edge), rooms = cells.map((cell) => (cell === NOWHERE ? 0 : plan.rooms[cell] ?? 0))
  const [here, there] = cells.map((cell) => ['sales', 'back'].includes(roomUse(plan, cell)))
  return here === there ? null : rooms.join(' ')
}
