// La fila di una cassa (CL-90, CL-91, CL-140, CL-143): chi ha finito la spesa sceglie la cassa, ci va, aspetta il suo turno e avanza. Che
// cosa fa un cliente prima e dopo lo dice customers/: qui comincia con `goToCheckout`, e finisce quando ha pagato.
import { LINE_JOINS_FROM } from '../../catalog'
import type { Facing, Id } from '../../shared/basics'
import { beside } from '../beside'
import { bagsIn } from '../notices/troubles'
import { facingTo } from '../plan/access'
import { FACINGS, cellBeside } from '../plan/cells'
import { isCheckout } from '../plan/kinds'
import { planOf } from '../plan/plan'
import { roadsTo, stepsFrom } from '../plan/roads'
import { findById, getById, type FurnitureState, type LineState, type PersonState, type Scanning, type State } from '../state'
import { begin } from '../tasks/gestures'
import { underway } from '../tasks/list'
import { setWake } from '../time/wakes'
import { show, tell } from '../view/news'
import { stepOn } from '../walk/walk'
import { cashierOf, scanningOf } from './serve'
import { lineSpots } from './spots'

/** Ha finito la lista, e ha qualcosa da pagare; o il negozio chiude (PA-70). Da qui in poi, quando si sveglia, ci pensa `wakeInLine`. */
export function goToCheckout(state: State, person: PersonState): void {
  if (isAtCheckout(state, person)) throw new Error(`fila: ${person.id} ci sta già andando`)
  setOut(state, person, chosenBy(state, person).id)
  if (person.from === null) setWake(state, 'person', person, state.now)
}
/** Se sta andando a una cassa, o ci aspetta. */
export const isAtCheckout = (state: State, person: PersonState): boolean => lineOf(state, person) !== undefined

/** La sveglia di chi va alla cassa, o ci aspetta: un passo, il suo posto, o il posto che si è liberato davanti a lui. */
export function wakeInLine(state: State, person: PersonState): void {
  if (person.from !== null) { person.from = null; person.since = state.now }
  const cashier = cashierOf(state, person)
  if (cashier) { beServed(state, person, cashier); return }
  const best = chosenBy(state, person), now = lineOf(state, person)!
  if (best.id !== now.checkout && mayChange(state, now, person, best)) {
    leaveLine(state, person)
    setOut(state, person, best.id)
  }
  const line = lineOf(state, person)!, spots = spotsOf(state, line)
  if (!isWaiting(line, person)) {
    person.goal = spots[Math.min(line.people.length, spots.length - 1)]
    if (!hasArrived(state, person, line, spots)) { stepOn(state, person); return }
    line.coming.splice(line.coming.indexOf(person.id), 1)
    line.people.push({ who: person.id, since: state.now })
    const party = person.visit?.party
    if (party) party.joined ??= state.now
    tellLine(state, line)
  }
  person.goal = spotOf(state, line, person)
  if (!stepOn(state, person)) waitHere(state, person, line)
}

/** Aspetta che passino la sua spesa, e poi paga: finisce insieme a chi lo serve (CL-86). */
function beServed(state: State, person: PersonState, { since, wake, gesture }: PersonState): void {
  const pays = since + scanningOf(person)
  if (state.now < pays) { setWake(state, 'person', person, pays); return }
  person.since = state.now
  begin(state, person, { gesture: { kind: 'pay', checkout: (gesture as Scanning).checkout }, facing: person.facing, lasts: wake! - state.now })
}

/** Esce dalla fila: ha pagato, o se ne va. Chi sta dietro avanza di un posto. */
export function leaveLine(state: State, person: PersonState): void {
  const line = lineOf(state, person)
  if (!line) return
  const going = line.coming.indexOf(person.id), at = line.people.findIndex(({ who }) => who === person.id)
  if (going >= 0) line.coming.splice(going, 1)
  if (at >= 0) {
    line.people.splice(at, 1)
    tellLine(state, line)
    wakeAll(state, line.people.slice(at).map(({ who }) => who))
  }
  if (line.people.length === 0 && line.coming.length === 0) state.lines.splice(state.lines.indexOf(line), 1)
}

/** La pianta è cambiata, un arredo è pronto, una cassa apre, o le arrivano le buste (CL-90, CL-160): chi andava a una cassa che non c'è più ne sceglie un'altra (CL-140), e gli altri riguardano dove devono stare. */
export function lookAgain(state: State): void {
  for (const { checkout, coming } of state.lines.filter((line) => !findById(state.furniture, line.checkout))) {
    state.lines.splice(state.lines.findIndex((line) => line.checkout === checkout), 1)
    for (const id of coming) { const person = getById(state.people, id, 'il cliente'); setOut(state, person, chosenBy(state, person).id) }
  }
  wakeAll(state, state.lines.flatMap(({ people, coming }) => [...people.map(({ who }) => who), ...coming]))
}

/** Se una cassa ha qualcuno in fila: allora non si sposta e non si vende (CO-68, CL-140). Chi ci sta ancora andando non conta. */
export const hasLine = (state: State, checkout: Id): boolean => peopleAt(state, checkout) > 0
/** Quanti sono in fila, compreso chi paga: «Cassa 1 · 3 in fila» (SC-35). */
export const peopleAt = (state: State, checkout: Id): number => state.lines.find((line) => line.checkout === checkout)?.people.length ?? 0
/** La cassa alla cui fila aspetta; `null` se non è in fila, o se ci sta ancora andando. */
export const waitsAt = (state: State, { id }: PersonState): Id | null => state.lines.find(({ people }) => people.some(({ who }) => who === id))?.checkout ?? null
/** Se aspetta in piedi al suo posto: allora non ha una sveglia, lo sveglia la fila quando si muove. */
export function isInPlace(state: State, person: PersonState): boolean {
  const line = lineOf(state, person)
  return line !== undefined && person.from === null && person.goal === null && isWaiting(line, person) && spotOf(state, line, person) === null
}

/** Aperta: qualcuno ci serve, o ci sta andando, e ha almeno una busta (CL-160). */
export const isServed = (state: State, checkout: FurnitureState): boolean =>
  bagsIn(checkout) > 0 && underway(state).some(({ work }) => work.kind === 'serve' && work.station === checkout.id)
/** Quale cassa viene prima: 0 una aperta, 1 una che ha le buste ma nessuno che serve, 2 una che non ne ha più (CL-90, CL-160). */
const rankOf = (state: State, checkout: FurnitureState): number => (bagsIn(checkout) === 0 ? 2 : isServed(state, checkout) ? 0 : 1)

/** Quella che sceglierebbe adesso, da dove sta: la più vicina fra quelle che vengono prima, senza contare la fila (CL-90). A parità la prima comprata. */
function chosenBy(state: State, person: PersonState): FurnitureState {
  const plan = planOf(state), spots = lineSpots(plan)
  let best: { readonly piece: FurnitureState; readonly rank: number; readonly steps: number } | null = null
  for (const piece of state.furniture) {
    if (piece.state !== 'ready' || !isCheckout(piece.model)) continue
    const steps = stepsFrom(roadsTo(plan, spots.get(piece.id)!.slice(0, 1), 'customers'), person.cell), rank = rankOf(state, piece)
    if (steps !== null && (!best || rank < best.rank || (rank === best.rank && steps < best.steps))) best = { piece, rank, steps }
  }
  if (!best) throw new Error(`fila: ${person.id} non arriva a nessuna cassa`)
  return best.piece
}
/** Chi è ancora in viaggio sceglie di nuovo a ogni passo. Chi è già in fila cambia solo per una cassa che viene prima della sua, mai per una più vicina (CL-90). */
const mayChange = (state: State, line: LineState, person: PersonState, best: FurnitureState): boolean =>
  !isWaiting(line, person) || rankOf(state, best) < rankOf(state, getById(state.furniture, line.checkout, 'la cassa'))

/** Le caselle in cui aspetterà, se va adesso alla cassa che sceglierebbe: dall'ultima della fila alla prima. */
export const lineAhead = (state: State, person: PersonState): readonly number[] => inUse(state, chosenBy(state, person).id)
/** Le caselle delle file come sono adesso, comprese quelle in cui si metterebbe chi arriva. */
export const queues = (state: State): readonly number[] => [...lineSpots(planOf(state)).keys()].flatMap((checkout) => inUse(state, checkout))
const inUse = (state: State, checkout: Id): readonly number[] => lineSpots(planOf(state)).get(checkout)!.slice(0, peopleAt(state, checkout) + 1)

const lineOf = (state: State, { id }: PersonState): LineState | undefined => state.lines.find(({ people, coming }) => coming.includes(id) || people.some(({ who }) => who === id))
const isWaiting = ({ people }: LineState, { id }: PersonState): boolean => people.some(({ who }) => who === id)
const spotsOf = (state: State, { checkout }: LineState): readonly number[] => lineSpots(planOf(state)).get(checkout)!

function setOut(state: State, person: PersonState, checkout: Id): void {
  let line = state.lines.find((one) => one.checkout === checkout)
  if (!line) {
    line = { checkout, people: [], coming: [] }
    const after = state.lines.findIndex((one) => one.checkout > checkout)
    state.lines.splice(after < 0 ? state.lines.length : after, 0, line)
  }
  line.coming.push(person.id)
  person.heading = null
}
/** È all'ultima casella. Se la fila è più lunga delle sue caselle basta esserci vicino: si aspetta dove si è. */
function hasArrived(state: State, person: PersonState, { people }: LineState, spots: readonly number[]): boolean {
  if (person.cell === person.goal) return true
  if (people.length < spots.length) return false
  const steps = stepsFrom(roadsTo(planOf(state), spots.slice(-1), 'customers'), person.cell)
  return steps !== null && steps <= LINE_JOINS_FROM
}
/** La casella in cui deve andare chi è in fila; `null` se è già al suo posto, o se la fila è più lunga delle sue caselle. */
function spotOf(state: State, line: LineState, person: PersonState): number | null {
  const spot = spotsOf(state, line)[line.people.findIndex(({ who }) => who === person.id)]
  return spot === undefined || spot === person.cell ? null : spot
}

/** Sta fermo finché la fila non si muove: il primo guarda la cassa, gli altri chi hanno davanti. */
function waitHere(state: State, person: PersonState, line: LineState): void {
  const spots = spotsOf(state, line), at = spots.indexOf(person.cell), ahead = at > 0 ? spots[at - 1] : null
  const piece = getById(state.furniture, line.checkout, 'la cassa')
  person.goal = null
  person.heading = null
  person.wake = null
  if (at >= 0) person.facing = ahead === null ? facingTo(piece, person.cell) : sideTo(person.cell, ahead)
  show(state, person)
  if (line.people[0].who === person.id) callCashier(state, line.checkout)
}
/** Tocca a un cliente: chi serve lì e stava aspettando se ne accorge. */
function callCashier(state: State, checkout: Id): void {
  for (const { who, work } of underway(state)) if (work.kind === 'serve' && work.station === checkout) {
    const cashier = getById(state.people, who, 'chi serve')
    if (cashier.wake === null) setWake(state, 'person', cashier, state.now)
  }
}
const sideTo = (cell: number, next: number): Facing => FACINGS.find((side) => cellBeside(cell, side) === next)!

/** Chi è a metà di un passo se ne accorge alla fine, e chi sta pagando finisce. */
function wakeAll(state: State, ids: readonly Id[]): void {
  for (const id of ids) {
    const person = getById(state.people, id, 'il cliente')
    if (person.from === null && person.gesture === null) setWake(state, 'person', person, state.now)
  }
}
/** Quanti sono in fila è cambiato. Se non li serve nessuno si vede subito (SC-131). */
function tellLine(state: State, { checkout, people }: LineState): void {
  tell(state, { is: 'line', at: state.now, checkout: beside(state).furniture.of(checkout), people: people.length })
  beside(state).watchNow = true
}
