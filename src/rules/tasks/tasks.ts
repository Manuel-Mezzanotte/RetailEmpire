// Gli incarichi (docs/tecnica/regole.md, 10): chi ne ha uno, darlo, toglierlo, e che cosa si fa quando suona la sveglia di una persona.
import type { OwnerWork } from '../../shared/commands'
import { beside } from '../beside'
import { lookAgain } from '../checkout/line'
import { unloadWaiting } from '../goods/deliveries'
import { canonical } from '../saves/canonical'
import { newId, type PersonState, type State, type TaskState } from '../state'
import { setWake } from '../time/wakes'
import { show } from '../view/news'
import { stepOn, stopWalking, tellRoad } from '../walk/walk'
import { begin, finishGesture, leaveGesture } from './gestures'
import { isGoing, isWaiting, type Next } from './job'
import { nextFor, ownWork, toFillFor, tripFor } from './jobs'

/** Che cosa sta facendo una persona; `undefined` se non ha niente da fare. */
export const taskOf = (state: State, { id }: PersonState): TaskState | undefined => state.tasks.find(({ who }) => who === id)

/**
 * Prende il posto di quello in corso (PA-32). Chi cammina finisce il passo e riparte come da fermo; chi è già sul posto comincia alla
 * prossima sveglia, che in pausa non suona (PA-44).
 */
export function giveTask(state: State, person: PersonState, work: OwnerWork): void {
  dropTask(state, person)
  state.tasks.push({ id: newId(state), work: ownWork(work), who: person.id, trip: null, toFill: toFillFor(state, person, work) })
  person.heading = null
  thinkAgain(state, person)
  if (work.kind === 'serve') lookAgain(state)      // una cassa apre: chi aspetta a una chiusa ci va (CL-90)
}
/** Smette subito, anche a metà di un gesto. Dove va dopo lo dice chi la chiama: se stava camminando cammina ancora. */
export function dropTask(state: State, person: PersonState): void {
  leaveGesture(state, person)
  const task = taskOf(state, person)
  if (!task) return
  state.tasks.splice(state.tasks.indexOf(task), 1)
  beside(state).roomFreed = true                 // ciò che il suo viaggio teneva riservato torna libero
}

/**
 * Che cosa chiede adesso il suo incarico; `null` se non ne ha, o se è finito. Prima guarda se il viaggio che sta facendo va ancora bene: se
 * no ne sceglie un altro, e i posti che non servono più tornano liberi.
 */
function decide(state: State, person: PersonState): Next {
  const task = taskOf(state, person)
  if (!task) return null
  const trip = tripFor(state, person, task)
  if (trip !== task.trip) beside(state).roomFreed = true
  task.trip = trip
  return nextFor(state, person, task)
}

/**
 * Chi ha un incarico rifà i conti: appena glielo danno, e ogni volta che cambia la pianta. Un gesto lo lascia solo se adesso va fatto da
 * un'altra parte: chi monta un pacco spostato lo raggiunge e continua (CO-64). Se non si può più fare, l'incarico finisce (PA-38).
 */
export function thinkAgain(state: State, person: PersonState): void {
  const next = decide(state, person)
  if (next === null) {
    dropTask(state, person)
    return stopWalking(state, person)
  }
  // prima finisce lo scontrino cominciato: a ciò che viene dopo ci pensa quando il cliente ha pagato (PA-33)
  if (isDoing(person, next) || person.gesture?.kind === 'scan') return
  leaveGesture(state, person)
  person.goal = isGoing(next) ? next.go : null
  if (person.from === null) setWake(state, 'person', person, state.now)
  tellRoad(state, person)
}
/** Se il gesto che sta facendo è già quello giusto. */
export const isDoing = ({ gesture, facing }: PersonState, next: NonNullable<Next>): boolean =>
  gesture !== null && 'gesture' in next && facing === next.facing && canonical(gesture) === canonical(next.gesture)

/**
 * Un cartellino è cambiato, o qualcuno ha comprato da un ripiano: chi porta della merce guarda se il suo viaggio va ancora bene (ME-51,
 * ME-66). Chi non c'entra non se ne accorge.
 */
export function checkTrips(state: State): void {
  for (const person of state.people) {
    const task = taskOf(state, person)
    if (task && tripFor(state, person, task) !== task.trip) thinkAgain(state, person)
  }
}

/**
 * La sveglia di una persona: ha finito un passo o un gesto, o aspettava solo che il tempo ripartisse. Se ha ancora strada fa il
 * prossimo passo. Se è arrivata, o se la strada si è chiusa, fa ciò che chiede il suo incarico; se non ne ha più, resta dov'è.
 */
export function wakeUp(state: State, person: PersonState): void {
  finishGesture(state, person, taskOf(state, person))
  // ha posato della merce: ciò che aspettava sul camion scende subito, e il prossimo viaggio può già contarci (ME-35, ME-54)
  if (beside(state).roomFreed) unloadWaiting(state)
  person.from = null
  person.since = state.now
  if (stepOn(state, person)) return
  const { goal } = person
  person.goal = null
  person.heading = null
  const next = decide(state, person)
  if (next === null) {
    dropTask(state, person)
    show(state, person)
  } else if (isGoing(next)) {
    person.goal = next.go
    stepOn(state, person)
  } else if (isWaiting(next)) {
    person.facing = next.wait
    show(state, person)
  } else begin(state, person, next)
  if (person.goal !== goal) tellRoad(state, person)
}
