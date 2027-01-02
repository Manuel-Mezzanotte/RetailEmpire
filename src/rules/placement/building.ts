// L'edificio che cresce e si rimpicciolisce, a porzioni (CO-23, CO-24, CO-25, CO-34), e una stanza che cambia uso (CO-28). Com'è dopo, che cosa si
// paga, che cosa torna, e perché non si può: la sagoma e il comando fanno la stessa domanda.
import { PORTIONS, getStructure } from '../../catalog'
import { cellNumber, type Cell, type Cents, type Portion } from '../../shared/basics'
import type { IndoorUse } from '../../shared/commands'
import type { StructureLook } from '../../shared/frame'
import type { Reason } from '../../shared/reasons'
import { FACINGS, FLOOR_CELLS, NOWHERE, areaCells, cellBeside, edgeNumber, edgeOf, onGrid } from '../plan/cells'
import { named } from '../plan/names'
import { footprint, roomUse, type Placed, type Plan, type WallPiece } from '../plan/plan'
import { backFor } from '../plan/structure'
import { isMine, tooPoor } from './furniture'
import { arrange } from './layout'
import { FULL_WALL, PARTITION, firstRemove, hangsOn, whyNotAfter } from './wall'

/** Che cosa succede ingrandendo lì. */
export interface GrowWork {
  /** L'edificio e gli arredi, a lavoro finito. */
  readonly structure: StructureLook
  readonly furniture: readonly Placed[]
  /** Le caselle che non erano ancora edificio: si pagano solo queste (CO-23). */
  readonly cells: readonly number[]
  /** Il numero della stanza che cresce, o di quella che nasce. */
  readonly room: number
  /** I marciapiedi coperti: spariscono, e rendono l'80% (CO-35). */
  readonly paving: readonly Placed[]
  readonly price: Cents
  readonly back: Cents
}
/** Che cosa succede togliendo quella porzione. */
export interface ShrinkWork {
  readonly structure: StructureLook
  readonly cells: readonly number[]
  /** I muri che spariscono o che cambiano: di un divisorio comprato torna l'80%. */
  readonly covers: readonly WallPiece[]
  /** Quanto torna delle caselle, e quanto in tutto. */
  readonly backForCells: Cents
  readonly back: Cents
}
export interface PortionInHand { readonly portion: Portion; readonly room: number | IndoorUse | null }

const CELL = getStructure('structure-floor').price
const isIndoors = (plan: Pick<Plan, 'structure' | 'rooms'>, cell: number): boolean => cell !== NOWHERE && ['sales', 'back'].includes(roomUse(plan, cell))
const fullWall = (cell: number, side: (typeof FACINGS)[number]): WallPiece => ({ edge: edgeOf(cell, side), piece: FULL_WALL, opens: false, back: 0 })
const isCell = (cell: Cell): boolean => [cell.col, cell.row, cell.floor].every((value) => Number.isSafeInteger(value)) && onGrid(cell)

/**
 * Ingrandire (CO-23, CO-24). `room` è la stanza che cresce; con un uso ne nasce una nuova; con `null` cresce quella che la porzione tocca di più.
 * Il primo motivo che si trova è quello che si legge: prima il posto, poi ciò che c'è già, poi i muri.
 */
export function growWork(plan: Plan, { portion, room }: PortionInHand, at: Cell): GrowWork | Reason {
  // i piani di sopra arrivano con la fase 4 (CO-96)
  if (!PORTIONS.includes(portion) || !isCell(at) || at.floor > 0) return { code: 'impossible' }
  const area = { at, width: portion, depth: portion }
  if (!isMine(plan, area)) return { code: 'place.notYours' }
  const cells = areaCells(area).filter((cell) => !isIndoors(plan, cell)), fresh = new Set(cells)
  if (cells.length === 0) return { code: 'building.already' }
  if (cells.some((cell) => roomUse(plan, cell) === 'dock')) return { code: 'place.wrongRoom', needs: 'dockClear' }

  const covered = plan.furniture.filter(({ model, place }) => footprint(model, place).some((cell) => fresh.has(cell)))
  const inTheWay = covered.find(({ model }) => model !== 'sidewalk')
  if (inTheWay) return { code: 'place.taken', by: named(inTheWay) }
  if (plan.structure.truckPath.some((cell) => fresh.has(cellNumber(cell)))) return { code: 'place.truckBlocked' }

  const { uses } = plan.structure, isNew = typeof room === 'string', grows = isNew ? uses.length + 1 : room ?? mostTouched(plan, cells)
  if (!isNew && grows !== null && (!Number.isSafeInteger(grows) || !['sales', 'back'].includes(uses[grows - 1]))) return { code: 'impossible' }
  // le caselle nuove fanno un pezzo solo con la loro stanza; le prime di una stanza nuova fra loro, e toccano l'edificio
  const starts = isNew ? cells.slice(0, 1) : cells.filter((cell) => FACINGS.some((side) => { const next = cellBeside(cell, side); return next !== NOWHERE && plan.rooms[next] === grows }))
  if (grows === null || spread(starts, (cell) => fresh.has(cell)).length < cells.length) return { code: 'room.apart' }
  if (isNew && !cells.some((cell) => FACINGS.some((side) => isIndoors(plan, cellBeside(cell, side))))) return { code: 'building.apart' }

  // il muro con la sua stanza sparisce, quello con un'altra diventa un divisorio, e dove si dà all'aperto se ne alza uno (CO-25)
  const gone = new Set<WallPiece>(), made: WallPiece[] = []
  for (const cell of cells) for (const side of FACINGS) {
    const next = cellBeside(cell, side)
    if (fresh.has(next)) continue
    const old = plan.pieces.get(edgeNumber(edgeOf(cell, side)))
    if (old) gone.add(old)
    if (!isIndoors(plan, next)) made.push(fullWall(cell, side))
    else if (plan.rooms[next] !== grows) made.push({ ...fullWall(cell, side), piece: PARTITION })
  }
  const first = [...gone].sort((a, b) => edgeNumber(a.edge) - edgeNumber(b.edge)).find(({ piece }) => piece !== FULL_WALL)
  if (first) return firstRemove(plan, first)
  const stays = new Set(made.map(({ edge }) => edgeNumber(edge))), hung = hangsOn(plan, [...gone].filter(({ edge }) => !stays.has(edgeNumber(edge))))
  if (hung) return hung

  const rooms = plan.structure.rooms.map((floor, index) => (index === 0 ? floor.map((number, cell) => (fresh.has(cell) ? grows : number)) : floor))
  const paving = covered.filter(({ model }) => model === 'sidewalk'), left = new Set(paving)
  return {
    structure: arrange({ ...plan.structure, rooms, uses: isNew ? [...uses, room] : uses, edges: [...plan.structure.edges.filter((edge) => !gone.has(edge)), ...made] }).structure,
    furniture: plan.furniture.filter((piece) => !left.has(piece)),
    cells, room: grows, paving, price: cells.length * CELL, back: paving.reduce((sum, { paid = 0 }) => sum + backFor(paid), 0),
  }
}
export function checkGrow(plan: Plan, item: PortionInHand, at: Cell, balance: Cents): Reason | null {
  const work = growWork(plan, item, at)
  return 'code' in work ? work : whyNotAfter(plan, work.structure, work.furniture) ?? tooPoor(work.price - work.back, balance)
}
/** La stanza con cui quelle caselle hanno più lati in comune; a parità quella con il numero più piccolo. */
function mostTouched(plan: Plan, cells: readonly number[]): number | null {
  const sides = plan.structure.uses.map(() => 0)
  for (const cell of cells) for (const side of FACINGS) { const next = cellBeside(cell, side); if (isIndoors(plan, next)) sides[plan.rooms[next] - 1]++ }
  const most = Math.max(...sides)
  return most === 0 ? null : sides.indexOf(most) + 1
}
/** Le caselle a cui si arriva da queste, senza uscire da quelle che vanno bene. */
function spread(from: readonly number[], isOne: (cell: number) => boolean): readonly number[] {
  const reached = new Set(from)
  // l'insieme si allunga mentre lo si scorre
  for (const cell of reached) for (const side of FACINGS) { const next = cellBeside(cell, side); if (next !== NOWHERE && isOne(next)) reached.add(next) }
  return [...reached]
}

/** Rimpicciolire (CO-34): spariscono le caselle di edificio che la porzione copre, anche se sono meno, e i loro muri. */
export function shrinkWork(plan: Plan, portion: Portion, at: Cell): ShrinkWork | Reason {
  if (!PORTIONS.includes(portion) || !isCell(at)) return { code: 'impossible' }
  const cells = Array.from({ length: portion * portion }, (_, i) => ({ col: at.col + (i % portion), row: at.row + Math.floor(i / portion), floor: at.floor }))
    .filter(onGrid).map(cellNumber).filter((cell) => cell < plan.rooms.length && isIndoors(plan, cell)), gone = new Set(cells)
  if (cells.length === 0) return { code: 'place.noFloor' }
  if (plan.furniture.some(({ model, place }) => footprint(model, place).some((cell) => gone.has(cell)))) return { code: 'building.notEmpty' }

  const covers = new Set<WallPiece>(), made: WallPiece[] = []
  for (const cell of cells) for (const side of FACINGS) {
    const next = cellBeside(cell, side), old = plan.pieces.get(edgeNumber(edgeOf(cell, side)))
    if (old) covers.add(old)
    // ciò che resta si chiude da solo (CO-25)
    if (isIndoors(plan, next) && !gone.has(next)) made.push(fullWall(cell, side))
  }
  const inOrder = [...covers].sort((a, b) => edgeNumber(a.edge) - edgeNumber(b.edge)), first = inOrder.find(({ piece }) => piece !== FULL_WALL && piece !== PARTITION)
  if (first) return firstRemove(plan, first)
  const stays = new Set(made.map(({ edge }) => edgeNumber(edge))), hung = hangsOn(plan, inOrder.filter(({ edge }) => !stays.has(edgeNumber(edge))))
  if (hung) return hung

  const left = Array.from(plan.rooms.keys()).filter((cell) => isIndoors(plan, cell) && !gone.has(cell)), isLeft = new Set(left)
  if (spread(left.slice(0, 1), (cell) => isLeft.has(cell)).length < left.length) return { code: 'building.splits' }
  const rooms = plan.structure.rooms.map((floor, index) => floor.map((number, cell) => (gone.has(index * FLOOR_CELLS + cell) ? 0 : number)))
  const backs = new Map((plan.structure.bought ?? []).flatMap(({ back, cells: its }) => its.map((cell) => [cell, back] as const))), backForCells = cells.reduce((sum, cell) => sum + (backs.get(cell) ?? 0), 0)
  return {
    structure: arrange({ ...plan.structure, rooms, edges: [...plan.structure.edges.filter((edge) => !covers.has(edge)), ...made] }).structure,
    cells, covers: inOrder, backForCells, back: inOrder.reduce((sum, { back }) => sum + back, backForCells),
  }
}
export function checkShrink(plan: Plan, portion: Portion, at: Cell): Reason | null {
  const work = shrinkWork(plan, portion, at)
  return 'code' in work ? work : whyNotAfter(plan, work.structure, plan.furniture)
}

/** L'edificio con una stanza che ha cambiato uso (CO-28). Le sue porte verso l'esterno diventano ingressi o portoni da sole (CO-13). */
export const withUse = (structure: StructureLook, room: number, use: IndoorUse): StructureLook =>
  ({ ...structure, uses: structure.uses.map((old, index) => (index === room - 1 ? use : old)) })
/** `customers`: le caselle in cui ci sono dei clienti. */
export function checkUse(plan: Plan, room: number, use: IndoorUse, customers: readonly number[]): Reason | null {
  const old = plan.structure.uses[room - 1]
  if (old === undefined || old === 'dock' || old === use) return { code: 'impossible' }
  return whyNotAfter(plan, withUse(plan.structure, room, use), plan.furniture, customers)
}
