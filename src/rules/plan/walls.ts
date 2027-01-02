// L'edificio nella partita: come cambiano muri, stanze e caselle, e che cosa si paga (CO-23, CO-34, CO-35, CO-128). Se si può lo ha già detto
// chi lo cambia (`placement/wall.ts`, `placement/building.ts`): qui si scrive ciò che hanno già fatto vedere alla sagoma.
import { getStructure } from '../../catalog'
import type { Edge } from '../../shared/basics'
import type { StructureLook } from '../../shared/frame'
import { beside } from '../beside'
import { pay } from '../money/pay'
import type { GrowWork, ShrinkWork, WallWork } from '../placement'
import type { PieceState, State } from '../state'
import { tell } from '../view/news'
import { planChanged } from '../walk/plan-changed'
import { FLOOR_CELLS, edgeNumber, edgesFrom, fromRuns, toRuns } from './cells'
import { oneTintFor } from './paint'
import { structureOf } from './structure'

/** Il pezzo nuovo: dove, quale, e quanto si è pagato. Uno spostato resta com'era, e a toglierlo rende la stessa metà. */
type NewPiece = Pick<PieceState, 'edge' | 'piece' | 'paid'>

/** Il lavoro si fa subito, tutto insieme. Ciò che torna entra per primo, un pezzo per volta (CO-128); poi si paga. */
export function changeWalls(state: State, { covers, price, structure }: WallWork, made: NewPiece | null): void {
  for (const { piece, back } of covers) if (back > 0) pay(state, { kind: 'resale', amount: back, about: piece })
  if (made && price > 0) pay(state, { kind: 'works', amount: 0 - price, about: made.piece })
  write(state, structure, made)
  if (made) oneTintFor(state, made.edge, getStructure(made.piece).width ?? 1)
  structureChanged(state)
}

const CELL = 'structure-floor'
/** L'edificio cresce (CO-23): i marciapiedi coperti spariscono e rendono per primi, poi si pagano le caselle nuove. */
export function growBuilding(state: State, { structure, cells, paving, price, back }: GrowWork): void {
  const { plan, now } = state, { furniture: slots } = beside(state)
  if (back > 0) pay(state, { kind: 'resale', amount: back, about: 'sidewalk' })
  pay(state, { kind: 'works', amount: 0 - price, about: CELL })
  // la pianta si rifà una volta sola, in fondo: un marciapiede non ferma nessuno
  const covered = new Set(paving.map(({ id }) => id))
  state.furniture.splice(0, state.furniture.length, ...state.furniture.filter(({ id }) => !covered.has(id)))
  for (const id of covered) tell(state, { is: 'furniture', at: now, slot: slots.leave(id), now: null })

  const paid = Math.round(price / cells.length), same = plan.bought.find((one) => one.paid === paid)
  const all = [...(same ? fromRuns(same.cells) : []), ...cells].sort((a, b) => a - b)
  plan.bought = [...plan.bought.filter((one) => one !== same), { paid, cells: toRuns(all) }].sort((a, b) => a.paid - b.paid)
  write(state, structure, null)
  structureChanged(state)
}
/** L'edificio si rimpicciolisce (CO-34). Torna l'80% delle caselle comprate, e dei divisori che spariscono con loro (CO-35). */
export function shrinkBuilding(state: State, { structure, covers, backForCells }: ShrinkWork): void {
  if (backForCells > 0) pay(state, { kind: 'resale', amount: backForCells, about: CELL })
  for (const { piece, back } of covers) if (back > 0) pay(state, { kind: 'resale', amount: back, about: piece })
  write(state, structure, null)
  structureChanged(state)
}
/** Una stanza cambia uso (CO-28): gratis, e subito. */
export function changeUse(state: State, structure: StructureLook): void {
  write(state, structure, null)
  structureChanged(state)
}

/** L'edificio o i terreni sono cambiati: la pianta si rifà, chi è di troppo si sposta (CO-50), e la vista li riceve interi. */
export function structureChanged(state: State): void {
  planChanged(state)
  tell(state, { is: 'structure', at: state.now, structure: structureOf(state) })
}

/** Stanze e muri com'erano nella sagoma. Di ciò che resta non cambia quanto si era pagato. */
function write(state: State, { rooms, uses, edges }: Pick<StructureLook, 'rooms' | 'uses' | 'edges'>, made: NewPiece | null): void {
  const { plan } = state, cells = uses.map((): number[] => [])
  rooms.forEach((floor, index) => floor.forEach((room, cell) => { if (room > 0) cells[room - 1].push(index * FLOOR_CELLS + cell) }))
  plan.rooms = uses.map((use, index) => ({ use, cells: toRuns(cells[index]) }))
  // ciò che non è più edificio non rende più niente
  const indoors = new Set(cells.flat())
  plan.bought = plan.bought.map(({ paid, cells: its }) => ({ paid, cells: toRuns(fromRuns(its).filter((cell) => indoors.has(cell))) })).filter(({ cells: its }) => its.length > 0)

  const before = new Map(plan.pieces.map((old) => [edgeNumber(old.edge), old]))
  plan.pieces = edges.map(({ edge, piece }): PieceState => {
    if (made && edgeNumber(edge) === edgeNumber(made.edge)) return { ...made, edge: plain(made.edge) }
    const old = before.get(edgeNumber(edge))
    // un muro che si è richiuso da solo non è costato niente (CO-35)
    return old?.piece === piece ? old : { edge: plain(edge), piece, paid: 0 }
  }).sort((a, b) => edgeNumber(a.edge) - edgeNumber(b.edge))
  // le tinte di ciò che c'è ancora. Si prendono da qui e non dalla sagoma: dipingere non rifà la pianta, e lei può avere quelle di prima
  const walls = new Set(edges.flatMap(({ edge, piece }) => edgesFrom(edge, getStructure(piece).width ?? 1)).map(edgeNumber))
  plan.floorTints = plan.floorTints.filter(({ cell }) => indoors.has(cell))
  plan.wallTints = plan.wallTints.filter(({ edge }) => walls.has(edgeNumber(edge)))
}
/** Un bordo arriva da un comando: nella partita entra solo ciò che è suo. */
const plain = ({ col, row, floor, side }: Edge): Edge => ({ col, row, floor, side })
