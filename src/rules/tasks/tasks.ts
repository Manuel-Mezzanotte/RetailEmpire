// Gli incarichi (docs/tecnica/regole.md, 10): darne uno, spostarlo, toglierlo, e che cosa si fa quando suona la sveglia di una persona.
import type { Id } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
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
import { nextFor, ownWork, toFillFor, tripFor, whyNotWork } from './jobs'
import { taskOf, tasksOf, underway, whyNotList, withMoved, withNew } from './list'
import { isGoingHome } from './trips'

/** Un lavoro nuovo comincia subito, se la persona è libera o se tocca a lui prima degli altri; se no aspetta (PA-32, PA-128). */
export function giveTask(state: State, person: PersonState, work: OwnerWork): void {
  setList(state, person, withNew(tasksOf(state, person), { id: newId(state), work: ownWork(work), who: person.id, trip: null, toFill: null, carries: false }))
}
/**
 * Perché un lavoro non si può dare; `null` se si può. È lo stesso motivo che spegne il suo pulsante (SC-58): prima la lista, poi il lavoro.
 * Un pulsante che lì non esiste però non compare nemmeno se quel lavoro è già in lista, o se la lista è piena.
 */
export function whyNotGive(state: State, person: PersonState, work: OwnerWork): Reason | null {
  const why = whyNotWork(state, person, work)
  return why?.code === 'impossible' ? why : whyNotList(state, person, ownWork(work)) ?? why
}
/** Cambia posto nella lista; `before`: davanti a chi, `null` in fondo. Ciò che arriva davanti a tutti comincia subito. */
export function moveTask(state: State, person: PersonState, id: Id, before: Id | null): void {
  // non stanno in ordine di id, e quindi niente `findById`
  const list = tasksOf(state, person), task = list.find((one) => one.id === id)
  if (task) setList(state, person, withMoved(list, task, list.find((one) => one.id === before) ?? null))
}
/** La ✕: esce uno solo. Se era quello in corso, si passa al prossimo. */
export const dropTask = (state: State, person: PersonState, id: Id): void => setList(state, person, tasksOf(state, person).filter((task) => task.id !== id))
/** Il negozio è chiuso e vuoto: «Servi» è finito, anche quello che aspettava, e la lista va avanti. Alla riapertura non torna da solo (PA-34). */
export function endServing(state: State): void {
  for (const person of state.people) {
    const list = tasksOf(state, person), left = list.filter(({ work }) => work.kind !== 'serve')
    if (left.length < list.length) setList(state, person, left)
  }
}
/** Smette subito, anche a metà di un gesto, e la lista si svuota (PA-129). Dove va dopo lo dice chi la chiama: se stava camminando cammina ancora. */
export function dropAll(state: State, person: PersonState): void {
  leaveGesture(state, person)
  if (!taskOf(state, person)) return
  putList(state, person, [])
  beside(state).roomFreed = true                 // ciò che il suo viaggio teneva riservato torna libero
}
/** Un arredo se ne va: i lavori che lo aspettavano escono dalla lista (PA-129). Chi ci sta lavorando se ne accorge quando cambia la pianta. */
export function forget(state: State, furniture: Id): void {
  const now = underway(state), isAbout = ({ work }: TaskState): boolean => ('furniture' in work && work.furniture === furniture) || ('station' in work && work.station === furniture)
  state.tasks.splice(0, state.tasks.length, ...state.tasks.filter((task) => now.includes(task) || !isAbout(task)))
}

function putList(state: State, { id }: PersonState, list: readonly TaskState[]): void {
  state.tasks.splice(0, state.tasks.length, ...state.tasks.filter(({ who }) => who !== id), ...list)
}
/**
 * La lista nuova di una persona. Se il primo è un altro, quello che era in corso si interrompe subito, senza perdere niente (PA-33): non
 * tiene più da parte né merce né posti, e la merce che uno aveva in mano gli resta (ME-65).
 */
function setList(state: State, person: PersonState, list: readonly TaskState[]): void {
  const was = taskOf(state, person)
  putList(state, person, list)
  if (list.at(0) === was) return
  leaveGesture(state, person)
  if (was) {
    was.trip = null
    beside(state).roomFreed = true
  }
  person.heading = null
  // `null`, e non `undefined`: chi non faceva niente ha comunque cambiato lavoro, e se è «Servi» la fila se ne deve accorgere (CL-90)
  thinkAgain(state, person, was ?? null)
}

/**
 * Che cosa gli chiede adesso il lavoro in corso. Se è finito, o se non si può più fare, esce e tocca al prossimo, nello stesso istante
 * (PA-128, PA-129); `null` se non ne resta nessuno.
 */
function decide(state: State, person: PersonState): Next {
  for (let task = taskOf(state, person); task; task = taskOf(state, person)) {
    const next = nextOf(state, person, task)
    if (next) return next
    state.tasks.splice(state.tasks.indexOf(task), 1)
    if (task.trip) beside(state).roomFreed = true
    person.heading = null
  }
  return null
}
/**
 * Uno che aspettava si guarda adesso per la prima volta: se non si può fare si salta, e se no si decide quali ripiani riempirà. Poi si
 * guarda se il viaggio che sta facendo va ancora bene: se no ne sceglie un altro, e i posti che non servono più tornano liberi.
 */
function nextOf(state: State, person: PersonState, task: TaskState): Next {
  if (task.toFill === null) {
    if (whyNotWork(state, person, task.work)) return null
    task.toFill = toFillFor(state, person, task.work)
  }
  const trip = tripFor(state, person, task)
  if (trip !== task.trip) beside(state).roomFreed = true
  task.trip = trip
  // da adesso la merce che ha in mano è per questo lavoro, se non la sta solo rimettendo a posto
  if (trip && person.goods.length > 0 && !isGoingHome(person, trip)) for (const other of tasksOf(state, person)) other.carries = other === task
  return nextFor(state, person, task)
}
/** Una cassa apre appena chi la serve comincia: chi aspetta a una chiusa ci va (CL-90). */
function tellLine(state: State, person: PersonState, was: TaskState | null): void {
  const now = taskOf(state, person)
  if (now !== was && now?.work.kind === 'serve') lookAgain(state)
}

/**
 * Chi ha un incarico rifà i conti: appena glielo danno, e ogni volta che cambia la pianta. Un gesto lo lascia solo se adesso va fatto da
 * un'altra parte: chi monta un pacco spostato lo raggiunge e continua (CO-64). Se non si può più fare, l'incarico finisce (PA-38). `was`:
 * quello che era in corso, se la lista è appena cambiata; `null` se non faceva niente.
 */
export function thinkAgain(state: State, person: PersonState, was: TaskState | null = taskOf(state, person) ?? null): void {
  turnTo(state, person, decide(state, person))
  tellLine(state, person, was)
}
function turnTo(state: State, person: PersonState, next: Next): void {
  // prima finisce lo scontrino cominciato: a ciò che viene dopo ci pensa quando il cliente ha pagato (PA-33)
  if (next && (isDoing(person, next) || person.gesture?.kind === 'scan')) return
  leaveGesture(state, person)
  if (next === null) return stopWalking(state, person)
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
  const was = taskOf(state, person)
  finishGesture(state, person, was)
  // ha posato della merce: ciò che aspettava sul camion scende subito, e il prossimo viaggio può già contarci (ME-35, ME-54)
  if (beside(state).roomFreed) unloadWaiting(state)
  person.from = null
  person.since = state.now
  if (stepOn(state, person)) return
  const { goal } = person
  person.goal = null
  person.heading = null
  const next = decide(state, person)
  if (next === null) show(state, person)
  else if (isGoing(next)) {
    person.goal = next.go
    stepOn(state, person)
  } else if (isWaiting(next)) {
    person.facing = next.wait
    show(state, person)
  } else begin(state, person, next)
  if (person.goal !== goal) tellRoad(state, person)
  tellLine(state, person, was ?? null)
}
