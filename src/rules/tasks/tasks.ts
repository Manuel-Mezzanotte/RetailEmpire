// Gli incarichi (docs/tecnica/regole.md, 10): chi ne ha uno, darlo, toglierlo, e che cosa si fa quando suona la sveglia di una persona.
import type { OwnerWork } from '../../shared/commands'
import { newId, type PersonState, type State, type TaskState } from '../state'
import { setWake } from '../time/wakes'
import { show } from '../view/news'
import { stepOn, stopWalking, tellRoad } from '../walk/walk'
import { begin, finishGesture, leaveGesture } from './gestures'
import { isGoing, type Next } from './job'
import { nextFor, ownWork } from './jobs'

/** Che cosa sta facendo una persona; `undefined` se non ha niente da fare. */
export const taskOf = (state: State, { id }: PersonState): TaskState | undefined => state.tasks.find(({ who }) => who === id)

/**
 * Prende il posto di quello in corso (PA-32). Chi cammina finisce il passo e riparte come da fermo; chi è già sul posto comincia alla
 * prossima sveglia, che in pausa non suona (PA-44).
 */
export function giveTask(state: State, person: PersonState, work: OwnerWork): void {
  dropTask(state, person)
  state.tasks.push({ id: newId(state), work: ownWork(work), who: person.id })
  person.heading = null
  thinkAgain(state, person)
}
/** Smette subito, anche a metà di un gesto. Dove va dopo lo dice chi la chiama: se stava camminando cammina ancora. */
export function dropTask(state: State, person: PersonState): void {
  leaveGesture(state, person)
  const task = taskOf(state, person)
  if (task) state.tasks.splice(state.tasks.indexOf(task), 1)
}

/**
 * Chi ha un incarico rifà i conti: appena glielo danno, e ogni volta che cambia la pianta. Un gesto lo lascia solo se adesso va fatto da
 * un'altra parte: chi monta un pacco spostato lo raggiunge e continua (CO-64). Se non si può più fare, l'incarico finisce (PA-38).
 */
export function thinkAgain(state: State, person: PersonState): void {
  const task = taskOf(state, person), next = task ? nextFor(state, person, task.work) : null
  if (next === null) {
    dropTask(state, person)
    return stopWalking(state, person)
  }
  if (isDoing(person, next)) return
  leaveGesture(state, person)
  person.goal = isGoing(next) ? next.go : null
  if (person.from === null) setWake(state, 'person', person, state.now)
  tellRoad(state, person)
}
/** Se il gesto che sta facendo è già quello giusto. */
export const isDoing = ({ gesture, facing }: PersonState, next: NonNullable<Next>): boolean =>
  gesture !== null && !isGoing(next) && facing === next.facing && gesture.kind === next.gesture.kind && gesture.furniture === next.gesture.furniture

/**
 * La sveglia di una persona: ha finito un passo o un gesto, o aspettava solo che il tempo ripartisse. Se ha ancora strada fa il
 * prossimo passo. Se è arrivata, o se la strada si è chiusa, fa ciò che chiede il suo incarico; se non ne ha più, resta dov'è.
 */
export function wakeUp(state: State, person: PersonState): void {
  finishGesture(state, person)
  person.from = null
  person.since = state.now
  if (stepOn(state, person)) return
  const { goal } = person, task = taskOf(state, person)
  person.goal = null
  person.heading = null
  const next = task ? nextFor(state, person, task.work) : null
  if (next === null) {
    dropTask(state, person)
    show(state, person)
  } else if (isGoing(next)) {
    person.goal = next.go
    stepOn(state, person)
  } else begin(state, person, next)
  if (person.goal !== goal) tellRoad(state, person)
}
