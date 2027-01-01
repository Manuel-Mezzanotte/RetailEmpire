// Camminare (docs/tecnica/regole.md, 8 e 9). Nella fase 1 le persone si attraversano (CL-78): basta seguire la mappa della meta.
import { PROFILE_NUMBERS, WALK_CELL, WHOLE } from '../../catalog'
import type { Facing, Time } from '../../shared/basics'
import { homeOf } from '../customers/neighbourhood'
import { cellBeside } from '../plan/cells'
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
 * conta (PA-116). Chi è fermo parte alla prossima sveglia, che in pausa non suona: è un lavoro, e aspetta che il tempo riparta (PA-44). Chi
 * ha cominciato uno scontrino parte quando lo ha finito (PA-33).
 */
export function sendTo(state: State, person: PersonState, goal: number): void {
  if (person.from === null && person.cell === goal) return stopWalking(state, person)
  person.goal = goal
  person.heading = null
  if (person.from === null && person.gesture === null) setWake(state, 'person', person, state.now)
  tellRoad(state, person)
}

/** Quanto ci mette per una casella. Un gruppo ha il passo del suo profilo (CL-05), chi lavora e un passante della fase 1 quello del proprietario. */
export function stepTime({ visit }: PersonState): Time {
  return visit?.party ? Math.round((WALK_CELL * WHOLE) / PROFILE_NUMBERS[homeOf(visit.group).profile].pace) : WALK_CELL
}

/** Si ferma dov'è, o alla fine del passo cominciato. */
export function stopWalking(state: State, person: PersonState): void {
  person.goal = null
  if (person.from === null && person.gesture === null) person.wake = null
  tellRoad(state, person)
}

/** Fa il prossimo passo verso la sua meta. Falso se è arrivato, se gli hanno detto di fermarsi, o se la strada si è chiusa e non ce n'è un'altra (PA-38). */
export function stepOn(state: State, person: PersonState): boolean {
  const way = nextWay(state, person)
  if (way === null) return false
  person.from = person.cell
  person.since = state.now                         // anche chi stava fermo da un pezzo, come in fila
  person.cell = cellBeside(person.cell, way)       // chi parte occupa subito la casella d'arrivo
  person.facing = way
  person.heading = way
  setWake(state, 'person', person, state.now + stepTime(person))
  show(state, person)
  return true
}

/** Da che parte andare; `null` se non c'è nessun passo da fare. */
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
  if (person.kind === 'owner') tell(state, { is: 'path', at: state.now, cells: Uint16Array.from(roadLeft(state, person)) })
}
