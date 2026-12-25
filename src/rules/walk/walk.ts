// Camminare (docs/tecnica/regole.md, 8 e 9). Nella fase 1 le persone si attraversano (CL-78): basta seguire la mappa della meta.
import { WALK_CELL } from '../../catalog'
import type { Facing } from '../../shared/basics'
import { beside } from '../beside'
import { cellAt, cellBeside } from '../plan/cells'
import { planOf, type Walkers } from '../plan/plan'
import { roadFrom, roadsTo, stepsFrom, wayFrom } from '../plan/roads'
import type { PersonState, State } from '../state'
import { setWake } from '../time/wakes'
import { show, tell } from '../view/news'

/** Che strade può fare: chi della squadra ha in mano della merce non passa da un ingresso (CO-12). */
export function walkersOf({ kind, goods }: PersonState): Walkers {
  if (kind === 'customer') return 'customers'
  return goods.length > 0 ? 'carriers' : 'squad'
}

/**
 * Manda una persona in una casella. Il passo cominciato lo finisce sempre; da lì riparte come se fosse ferma, quindi com'era girata non
 * conta (PA-116). Chi è fermo parte alla prossima sveglia, che in pausa non suona: è un lavoro, e aspetta che il tempo riparta (PA-44).
 */
export function sendTo(state: State, person: PersonState, goal: number): void {
  if (person.from === null && person.cell === goal) return stopWalking(state, person)
  person.goal = goal
  person.heading = null
  if (person.from === null) setWake(state, 'person', person, state.now)
  tellRoad(state, person)
}

/** Si ferma dov'è, o alla fine del passo cominciato. */
export function stopWalking(state: State, person: PersonState): void {
  person.goal = null
  if (person.from === null) person.wake = null
  tellRoad(state, person)
}

/** La sveglia di chi cammina: è arrivato in una casella, o sta per partire. Fa il prossimo passo, se ce n'è uno. */
export function walkOn(state: State, person: PersonState): void {
  person.from = null
  person.since = state.now
  const way = nextWay(state, person)
  if (way === null) {
    const wasGoing = person.goal !== null
    person.goal = null
    person.heading = null
    if (wasGoing) tellRoad(state, person)
  } else {
    person.from = person.cell
    person.cell = cellBeside(person.cell, way)     // chi parte occupa subito la casella d'arrivo
    person.facing = way
    person.heading = way
    setWake(state, 'person', person, state.now + WALK_CELL)
  }
  show(state, person)
}

/** Da che parte andare; `null` se è arrivato, se gli hanno detto di fermarsi, o se la strada si è chiusa e non ce n'è un'altra (PA-38). */
function nextWay(state: State, person: PersonState): Facing | null {
  if (person.goal === null || person.goal === person.cell) return null
  const map = roadsTo(planOf(state), [person.goal], walkersOf(person))
  return stepsFrom(map, person.cell) === null ? null : wayFrom(map, person.cell, person.heading)
}

/** Le caselle che gli restano, dopo quella in cui sta entrando. Vuota se è fermo, o se non si arriva più. */
export function roadLeft(state: State, person: PersonState): readonly number[] {
  if (person.goal === null) return []
  return roadFrom(roadsTo(planOf(state), [person.goal], walkersOf(person)), person.cell, person.heading) ?? []
}
/** La strada del proprietario si disegna (AS-88), quella degli altri no. Parte solo quando cambia: le caselle passate le toglie la vista. */
export function tellRoad(state: State, person: PersonState): void {
  if (person.kind === 'owner') tell(state, { is: 'path', at: state.now, cells: roadLeft(state, person).map(cellAt) })
}

/**
 * La pianta è cambiata: una posa, un arrivo, uno spostamento, una vendita, un lavoro. Dipingere no. Quella ricavata si butta, e con lei
 * le mappe delle strade: chi cammina guarda quella nuova al prossimo passo (CO-53), e la strada disegnata cambia subito.
 */
export function planChanged(state: State): void {
  beside(state).plan = null
  for (const person of state.people) if (person.goal !== null) tellRoad(state, person)
}
