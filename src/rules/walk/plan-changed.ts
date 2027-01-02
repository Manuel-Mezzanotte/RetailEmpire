// La pianta è cambiata: una posa, l'arrivo di un pacco, uno spostamento, una vendita, un lavoro. Dipingere no (docs/tecnica/regole.md, 7).
// Quella ricavata si butta solo da qui: le caselle delle file vengono da lei, e chi è in fila aspetta senza una sveglia. Va svegliato (CL-90).
import { STEP_ASIDE } from '../../catalog'
import { cellFrom } from '../../shared/basics'
import { beside } from '../beside'
import { lookAgain } from '../checkout/line'
import { shopsAgain } from '../customers/shopping'
import { planOf, roomUse, type Plan, type Walkers } from '../plan/plan'
import { roadsTo, stepsFrom } from '../plan/roads'
import type { PersonState, State } from '../state'
import { leaveGesture } from '../tasks/gestures'
import { taskOf } from '../tasks/list'
import { thinkAgain } from '../tasks/tasks'
import { setWake } from '../time/wakes'
import { show } from '../view/news'
import { nearestCells } from './nearest'
import { tellRoad, walkersOf } from './walk'

/**
 * Quella ricavata si butta, e con lei le mappe delle strade. Chi è rimasto sotto o chiuso si sposta (CO-50), e anche chi era dentro l'edificio e adesso è fuori, o il contrario; poi chi ha un incarico rifà
 * i conti, un cliente guarda se il suo ripiano è ancora lì (CL-138), e chi cammina e basta guarda la pianta nuova al prossimo passo (CO-53).
 * La strada disegnata cambia subito.
 */
export function planChanged(state: State): void {
  const own = beside(state), before = own.plan
  own.plan = null
  const ways = new Map<Walkers, CanLeave>()          // una domanda per tutti quelli che fanno le stesse strade
  for (const person of state.people) {
    const walkers = walkersOf(person), canLeave = ways.get(walkers) ?? wayOut(planOf(state), walkers)
    ways.set(walkers, canLeave)
    // anche chi sta dove l'edificio è arrivato, o dove non c'è più: chi era fuori resta fuori, e chi era dentro dentro
    const plan = planOf(state), was = before ?? plan
    if (!canLeave(person.cell) || isInside(was, person.cell) !== isInside(plan, person.cell)) stepAside(state, person, was, canLeave)
  }
  for (const person of state.people) {
    if (taskOf(state, person)) thinkAgain(state, person)
    else if (person.visit) shopsAgain(state, person)
    else if (person.goal !== null) tellRoad(state, person)
  }
  lookAgain(state)
}

/**
 * Un arredo è pronto. Occupava già le sue caselle: si cammina come prima, e nessuno si sposta. Ma da adesso conta per le file, che possono
 * passare da un'altra parte (CL-91), e chi è in fila riguarda dove deve stare.
 */
export function readyInPlan(state: State): void {
  beside(state).plan = null
  lookAgain(state)
}

type CanLeave = (cell: number) => boolean
/** Da quali caselle si può uscire: chi ci sta arriva fino a un ingresso, da dentro o da fuori. Sotto un arredo non si sta, e quindi no. */
function wayOut(plan: Plan, walkers: Walkers): CanLeave {
  const map = roadsTo(plan, plan.doors.filter(({ entrance }) => entrance).flatMap(({ cells }) => cells), walkers)
  return (cell) => stepsFrom(map, cell) !== null
}
const isInside = (plan: Plan, cell: number): boolean => ['sales', 'back'].includes(roomUse(plan, cell))

/**
 * Va subito nella casella più vicina da cui si può uscire; a parità la più a nord, poi la più a ovest. Chi un attimo prima era
 * nell'edificio ci resta, chi era fuori resta fuori (CO-124). Le regole lo contano già arrivato: il gesto dura un attimo, e da lì riparte
 * come da fermo.
 */
function stepAside(state: State, person: PersonState, before: Plan, canLeave: CanLeave): void {
  const plan = planOf(state), { cell } = person, inside = isInside(before, cell)
  const free = nearestCells(cellFrom(cell), (other) => canLeave(other) && isInside(plan, other) === inside)
  if (free.length === 0) throw new Error(`pianta: per ${person.kind} ${person.id} non c'è nessuna casella da cui uscire`)
  leaveGesture(state, person)
  // a metà di un passo parte ancora da dove stava
  person.from ??= cell
  person.cell = free[0]
  person.since = state.now
  person.heading = null
  setWake(state, 'person', person, state.now + STEP_ASIDE)
  show(state, person, true)
}
