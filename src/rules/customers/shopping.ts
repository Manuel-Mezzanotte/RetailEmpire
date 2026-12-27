// La spesa di un cliente (CL-51, CL-58…61, CL-149): a quale ripiano va, quale posto prenota lì davanti, che cosa fa quando ci arriva. Si
// decide da capo a ogni passo e alla fine di ogni gesto: così un ripiano che si svuota, o che cambia posto, non lo coglie mai di sorpresa.
import { CUSTOMER_TIMES, PLACE_STEPS, PLACE_RETRY, getFurniture, getProduct } from '../../catalog'
import type { CatalogId, Cents, Facing, Time } from '../../shared/basics'
import { beside } from '../beside'
import { goToCheckout, isAtCheckout } from '../checkout/line'
import { moveUnits } from '../goods/move'
import { pickedFrom } from '../goods/reserved'
import { closest, type Spot } from '../goods/shelves'
import { isBehindDoor, isStorage } from '../goods/storage'
import { accepts } from '../money/accept'
import { gaveUp } from '../money/days'
import { cellsForShelf, facingTo } from '../plan/access'
import { planOf, roomUse } from '../plan/plan'
import { arrivalFrom, roadsTo, stepsFrom } from '../plan/roads'
import { findById, getById, type AimState, type Gesture, type Missing, type PersonState, type Picking, type State, type Waiting } from '../state'
import { begin, leaveGesture } from '../tasks/gestures'
import type { Doing } from '../tasks/job'
import { checkTrips } from '../tasks/tasks'
import { setWake } from '../time/wakes'
import { faceOf } from '../view/looks'
import { tell } from '../view/news'
import { stepOn } from '../walk/walk'
import { goHome, visitOf } from './visit'

/** Continua la spesa da dove sta: un passo, un gesto o, finito l'elenco, la cassa o l'uscita. */
export function goShopping(state: State, person: PersonState): void {
  const visit = visitOf(person), aim = aimOf(state, person)
  if (visit.aim !== aim) {
    leavePlace(state, person)
    visit.aim = aim
  }
  if (!aim) return seekNothing(state, person)
  const places = placesFor(state, aim), map = roadsTo(planOf(state), places, 'customers'), steps = stepsFrom(map, person.cell)
  if (aim.place !== null && !places.includes(aim.place)) aim.place = null
  if (steps !== null && steps <= PLACE_STEPS) aim.place ??= placeFor(state, person, places)
  if (aim.place === person.cell) {
    const deed = deedAt(state, person, aim)
    begin(state, person, deed)
    // da adesso quei pezzi sono suoi: chi li stava andando a togliere di lì guarda se il suo viaggio va ancora bene (ME-51)
    if (deed.gesture.kind === 'pick') checkTrips(state)
    return
  }
  person.goal = aim.place ?? (steps !== null && steps > PLACE_STEPS ? arrivalFrom(map, person.cell, person.heading) : null)
  if (stepOn(state, person)) return
  // i posti sono tutti presi: aspetta dov'è. Chi ne lascia uno lo sveglia
  begin(state, person, doing(state, { kind: 'wait', place: { at: 'onShelf', furniture: aim.furniture, shelf: aim.shelf } }, person.facing))
}
/** Un gesto della spesa, e quanto dura (CL-59, CL-61). Un'anta a battente si apre una volta sola, per tutti i pezzi. */
function doing(state: State, gesture: Shopping, facing: Facing): Doing { return { gesture, facing, lasts: shoppingLasts(state, gesture) } }
export type Shopping = Picking | Missing | Waiting
export const isShopping = (gesture: Gesture): gesture is Shopping => gesture.kind === 'pick' || gesture.kind === 'miss' || gesture.kind === 'wait'
export function shoppingLasts(state: State, gesture: Shopping): Time {
  const { first, more, swingDoor, miss } = CUSTOMER_TIMES
  if (gesture.kind === 'wait') return PLACE_RETRY
  if (gesture.kind === 'miss') return miss
  const { units, place: { furniture, shelf } } = gesture
  return first + (units - 1) * more + (isBehindDoor(getById(state.furniture, furniture, 'l’arredo').model, shelf) ? swingDoor : 0)
}

// ---------------------------------------------------------------- quale ripiano

/** Il ripiano a cui sta andando, se va ancora bene. Se lì non ce n'è più, o se non ne ha uno, lo cerca adesso (CL-60, CL-138, CL-139). */
function aimOf(state: State, person: PersonState): AimState | null {
  const { aim } = visitOf(person), spot = aim && spotOf(state, aim)
  if (aim && spot && leftFor(state, spot, aim.product) > 0) return aim
  const found = seek(state, person)
  if (!found) return null
  const { furniture: { id }, shelf, product } = found
  // sono tutti vuoti, e quello è ancora il più vicino: ci va lo stesso, e da quando ci andava
  return aim?.furniture === id && aim.shelf === shelf && aim.product === product ? aim : { furniture: id, shelf, product, since: state.now, place: null }
}
/**
 * Il prossimo articolo, e dove. Di ognuno il ripiano più vicino che ne ha o, se sono tutti vuoti, il più vicino e basta (CL-59); fra gli
 * articoli, il più vicino a piedi (CL-58). `null` se nessuno di quelli che gli mancano ha un ripiano.
 */
function seek(state: State, person: PersonState): (Spot & { readonly product: CatalogId }) | null {
  const from = { cell: person.cell, walkers: 'customers' } as const
  return closest(state, visitOf(person).list.flatMap(({ product, went }) => {
    const shelves = went === null ? shelvesFor(state, product) : [], full = shelves.filter((spot) => leftFor(state, spot, product) > 0)
    const best = closest(state, full.length > 0 ? full : shelves, from)
    return best ? [{ ...best, product }] : []
  }), from)
}
/** I ripiani in sala di un prodotto: quelli con il suo cartellino, e quelli che ne hanno ancora dei pezzi anche se ormai sono di un altro (CL-139). */
const shelvesFor = (state: State, product: CatalogId): readonly Spot[] => state.furniture.flatMap((furniture) =>
  (furniture.state !== 'ready' || isStorage(getFurniture(furniture.model)) ? [] : furniture.shelves
    .flatMap((spot, index) => (spot.label === product || spot.product === product ? [{ furniture, shelf: index + 1 }] : []))))
/** Quanti pezzi può ancora prendere lui: quelli che un altro cliente sta già prendendo sono dell'altro (ME-05). */
function leftFor(state: State, { furniture, shelf }: Spot, product: CatalogId): number {
  const spot = furniture.shelves[shelf - 1]
  return spot.product === product ? spot.units - pickedFrom(state, { at: 'onShelf', furniture: furniture.id, shelf }) : 0
}
/** `null` se l'arredo non c'è più. */
function spotOf(state: State, { furniture: id, shelf }: AimState): Spot | null {
  const furniture = findById(state.furniture, id)
  return furniture?.state === 'ready' ? { furniture, shelf } : null
}

// ---------------------------------------------------------------- il posto lì davanti

/** Le caselle da cui si arriva a quel ripiano (PA-124). */
function placesFor(state: State, aim: AimState): readonly number[] {
  const spot = spotOf(state, aim)
  return spot ? cellsForShelf(planOf(state), spot.furniture, spot.shelf, 'customers') : []
}
/** Il posto che uno ha prenotato. */
const placeOf = ({ visit }: PersonState): number | null => visit?.aim?.place ?? null
/** Chi va al suo ripiano da più tempo; a parità chi è entrato prima (CL-60). */
const longest = (a: PersonState, b: PersonState): number => (a.visit?.aim?.since ?? 0) - (b.visit?.aim?.since ?? 0) || a.id - b.id

/** Il posto da prenotare: il più vicino fra quelli liberi. Se sono tutti presi, quello di chi non è ancora arrivato e ci va da meno tempo di lui. */
function placeFor(state: State, person: PersonState, places: readonly number[]): number | null {
  const others = state.people.filter((other) => other !== person && places.some((cell) => cell === placeOf(other)))
  const free = places.filter((cell) => !others.some((other) => placeOf(other) === cell))
  if (free.length > 0) return arrivalFrom(roadsTo(planOf(state), free, 'customers'), person.cell, person.heading)
  const late = others.filter((other) => other.cell !== placeOf(other) && longest(person, other) < 0).sort(longest).at(-1), aim = late?.visit?.aim
  if (!aim) return null
  const { place } = aim
  // se ne accorge al prossimo passo: ne cerca un altro, o aspetta
  aim.place = null
  return place
}
/** Lascia il suo posto. Chi lo aspettava ci riprova subito, e per primo chi ci va da più tempo. */
export function leavePlace(state: State, person: PersonState): void {
  const visit = visitOf(person), place = placeOf(person)
  visit.aim = null
  if (place === null) return
  const waiting = state.people.filter(({ gesture, visit: its }) => gesture?.kind === 'wait' && its?.aim && placesFor(state, its.aim).includes(place))
  for (const other of waiting.sort(longest)) setWake(state, 'person', other, state.now)
}

// ---------------------------------------------------------------- davanti al ripiano, e senza un ripiano

/** Il prezzo esposto adesso. Finché non si può cambiare è quello consigliato. */
const priceOf = (product: CatalogId): Cents => getProduct(product).price

/** Prende, oppure si accorge che manca o che costa troppo (CL-51, CL-59, CL-149). */
function deedAt(state: State, person: PersonState, aim: AimState): Doing {
  const visit = visitOf(person), { product, shelf } = aim, spot = spotOf(state, aim), wanted = visit.list.find((article) => article.product === product)
  if (!spot || !wanted) throw new Error(`clienti: ${person.id} non sa che cosa cercare davanti al ripiano ${shelf} di ${aim.furniture}`)
  const place = { at: 'onShelf', furniture: aim.furniture, shelf } as const, facing = facingTo(spot.furniture, person.cell)
  const miss = (went: Missing['went']): Doing => doing(state, { kind: 'miss', product, went, place }, facing), left = leftFor(state, spot, product), price = priceOf(product)
  if (left < 1) return miss('missing')
  // chi non lo prenderebbe nemmeno al prezzo consigliato ne fa a meno, e non è deluso
  if (!accepts(state, visit, product, price)) return miss(accepts(state, visit, product, getProduct(product).price) ? 'price' : 'without')
  return doing(state, { kind: 'pick', product, units: Math.min(wanted.units, left), price, place }, facing)
}

/** Gli articoli che restano non hanno un ripiano: si accorge che mancano lì dove si trova, ma prima entra (CL-59). Se non ne restano, ha finito. */
function seekNothing(state: State, person: PersonState): void {
  const article = visitOf(person).list.find(({ went }) => went === null), plan = planOf(state)
  if (!article) return finishList(state, person)
  if (roomUse(plan, person.cell) === 'outside') {
    const inside = plan.doors.flatMap(({ entrance, cells }) => (entrance ? cells.filter((cell) => roomUse(plan, cell) !== 'outside') : []))
    person.goal = arrivalFrom(roadsTo(plan, inside, 'customers'), person.cell, person.heading)
    if (stepOn(state, person)) return
  }
  begin(state, person, doing(state, { kind: 'miss', product: article.product, went: 'missing', place: null }, person.facing))
}
/**
 * Ha guardato tutta la lista. Con qualcosa da pagare va alla cassa. Senza niente se ne va, con una causa sola (CL-97): quella dell'articolo più
 * in alto che mancava, o che costava troppo; se ne ha fatto a meno di tutti, è il prezzo (CL-149).
 */
function finishList(state: State, person: PersonState): void {
  const { list, taken } = visitOf(person)
  if (taken.length > 0) return goToCheckout(state, person)
  const cause = list.find(({ went }) => went === 'missing' || went === 'price') ?? list.at(0)
  if (cause) gaveUp(state, { cause: cause.went === 'missing' ? 'missing' : 'price', product: cause.product })
  goHome(state, person)
}

// ---------------------------------------------------------------- alla fine di un gesto

/** Il pezzo passa a lui adesso, una volta sola (ME-05), al prezzo che ha visto (CL-64). Oppure quell'articolo non lo cerca più. */
export function finishShopping(state: State, person: PersonState, gesture: Picking | Missing): void {
  const visit = visitOf(person), { product } = gesture, face = faceOf(person), article = visit.list.find((one) => one.product === product)
  if (!article) throw new Error(`clienti: ${person.id} non cercava ${product}`)
  article.went = gesture.kind === 'pick' ? 'taken' : gesture.went
  if (gesture.kind === 'pick') {
    const { units, price, place } = gesture
    visit.taken.push({ product, units, price })
    moveUnits(state, { product, units, from: place, to: { at: 'withCustomer', person: person.id }, by: person.id })
  }
  leavePlace(state, person)
  if (faceOf(person) !== face) tell(state, { is: 'mood', at: state.now, who: beside(state).people.of(person.id), face: faceOf(person), hurry: false })
  // sul ripiano c'è di nuovo posto: chi sta portando della merce ci pensa di nuovo
  if (gesture.kind === 'pick') checkTrips(state)
}

/**
 * La pianta è cambiata (CL-138): un gesto va avanti solo se quel ripiano è ancora lì davanti. Se no, o se stava aspettando, ci ripensa
 * subito. Chi è alla cassa segue la sua fila, e chi sta pagando finisce (CL-140).
 */
export function shopsAgain(state: State, person: PersonState): void {
  if (!person.gesture || isAtCheckout(state, person) || goesOnHere(state, person, person.gesture)) return
  leaveGesture(state, person)
  setWake(state, 'person', person, state.now)
}
/** Se un gesto si può finire da dove sta. Chi si è accorto di un articolo che non ha nessun ripiano non guarda niente: finisce sempre. */
export function goesOnHere(state: State, { cell, facing, visit }: PersonState, gesture: Gesture): boolean {
  if (gesture.kind === 'miss' && gesture.place === null) return true
  const aim = visit?.aim ?? null, spot = aim && spotOf(state, aim)
  return gesture.kind !== 'wait' && aim !== null && spot !== null && placesFor(state, aim).includes(cell) && facingTo(spot.furniture, cell) === facing
}
