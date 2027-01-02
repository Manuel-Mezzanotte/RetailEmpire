// La spesa di un cliente (CL-51, CL-58…61, CL-149): a quale ripiano va, che cosa fa quando ci arriva. Si
// decide da capo a ogni passo e alla fine di ogni gesto: così un ripiano che si svuota, o che cambia posto, non lo coglie mai di sorpresa.
import { CUSTOMER_TIMES } from '../../catalog'
import type { Facing, Time } from '../../shared/basics'
import { beside } from '../beside'
import { goToCheckout, isAtCheckout } from '../checkout/line'
import { moveUnits } from '../goods/move'
import { isBehindDoor } from '../goods/storage'
import { isOver } from '../growth/open'
import { priceOf } from '../money/prices'
import { facingTo } from '../plan/access'
import { planOf, roomUse } from '../plan/plan'
import { arrivalFrom, roadsTo, stepsFrom } from '../plan/roads'
import { getById, type AimState, type Gesture, type Missing, type PersonState, type Picking, type State, type VisitState } from '../state'
import { begin, leaveGesture } from '../tasks/gestures'
import type { Doing } from '../tasks/job'
import { checkTrips } from '../tasks/tasks'
import { setWake } from '../time/wakes'
import { faceOf } from '../view/looks'
import { tell } from '../view/news'
import { stepOn } from '../walk/walk'
import { isBrowsing, isLost, looksAround, looksHere, tellNothing, wentForNothing } from './browse'
import { leaveOut } from './carries'
import { giveUp, noteLack, noteMiss } from './cause'
import { temptedBy } from './impulse'
import { isLending, lendsHere, runsErrand } from './lend'
import { similarFor, walksOutOver } from './similar'
import { aimAt, insideDoors, leftFor, nearestTo, placesFor, shelvesFor, spotOf, stockedWith } from './spots'
import { thinkOfList, thinkOfMiss, thinkOfPrices, thinkOfRoom } from './thoughts'
import { goHome, visitOf } from './visit'
import { isBought, limitOf, verdictOf, wantOf, type Want } from './wants'

/** Continua la spesa da dove sta: un passo, un gesto o, finito l'elenco, la cassa o l'uscita. Prima prende ciò con cui portarla (CL-65). */
export function goShopping(state: State, person: PersonState): void {
  forget(state, person)
  if (runsErrand(state, person)) return
  const visit = visitOf(person)
  leaveOut(visit)
  thinkOfRoom(state, visit)
  const aim = visit.aim = aimOf(state, person)
  if (!aim) return seekNothing(state, person)
  // intanto un suo articolo un ripiano ce l'ha: non è più uno che non trova niente. Un acquisto d'impulso non era nella lista, e non cambia niente
  if (visit.swap === null && aim.product !== visit.impulse) visit.browse = null
  const places = placesFor(state, aim)
  // è arrivato: prende, chiunque ci sia lì davanti (CL-60, CL-78)
  if (places.includes(person.cell)) {
    const deed = deedAt(state, person, aim)
    begin(state, person, deed)
    // da adesso quei pezzi sono suoi: chi li stava andando a togliere di lì guarda se il suo viaggio va ancora bene (ME-51)
    if (deed.gesture.kind === 'pick') checkTrips(state)
    return
  }
  person.goal = arrivalFrom(roadsTo(planOf(state), places, 'customers'), person.cell, person.heading)
  stepOn(state, person)
}
/** La merce rimasta è finita mentre lui era in giro: la toglie dalla lista. Non gli manca, e se non prende altro non è una vendita persa (CL-39). */
function forget(state: State, person: PersonState): void {
  const { list } = visitOf(person), face = faceOf(person), kept = list.filter(({ product, went }) => went !== null || !isOver(state, product))
  if (kept.length === list.length) return
  list.splice(0, list.length, ...kept)
  if (faceOf(person) !== face) tell(state, { is: 'mood', at: state.now, who: beside(state).people.of(person.id), face: faceOf(person), hurry: false })
}
/** Un gesto della spesa, e quanto dura (CL-59, CL-61). Un'anta a battente si apre una volta sola, per tutti i pezzi. */
function doing(state: State, gesture: Shopping, facing: Facing): Doing { return { gesture, facing, lasts: shoppingLasts(state, gesture) } }
export type Shopping = Picking | Missing
export const isShopping = (gesture: Gesture): gesture is Shopping => gesture.kind === 'pick' || gesture.kind === 'miss'
export function shoppingLasts(state: State, gesture: Shopping): Time {
  const { first, more, swingDoor, miss } = CUSTOMER_TIMES
  if (gesture.kind === 'miss') return miss
  const { units, place: { furniture, shelf } } = gesture
  return first + (units - 1) * more + (isBehindDoor(getById(state.furniture, furniture, 'l’arredo').model, shelf) ? swingDoor : 0)
}

// ---------------------------------------------------------------- quale ripiano

/**
 * Che cosa va a prendere adesso, e dove. Il simile di un articolo che mancava viene prima di tutto (CL-52); chi senza un essenziale non
 * transige non cerca più niente (CL-53); poi c'è ciò che lo tenta mentre passa (CL-56), e infine la lista.
 */
function aimOf(state: State, person: PersonState): AimState | null {
  const visit = visitOf(person), { aim } = visit, still = aim && stillGood(state, person, aim) ? aim : null
  if (visit.swap !== null) {
    const offer = still ? null : similarFor(state, person, visit.list.find(({ product }) => product === visit.swap)!)
    if (still || offer) return still ?? aimAt(offer!)
    visit.swap = null
  }
  if (walksOutOver(state, visit)) return null
  if (visit.impulse !== null && !isBought(visit, visit.impulse)) {
    if (still && verdictOf(state, visit, wantOf(visit, visit.impulse)!, priceOf(state, visit.impulse)) === 'takes') return still
    visit.impulse = null
  }
  const tempting = temptedBy(state, person, visit.list.every(({ went }) => went !== null) && visit.taken.length > 0)
  if (tempting) { visit.impulse = tempting.product; return aimAt(tempting) }
  return still ?? nextOnList(state, person)
}
/** Se là ce n'è ancora, e ci si arriva. Se no ne cerca un altro adesso (CL-138, CL-139). */
function stillGood(state: State, person: PersonState, aim: AimState): boolean {
  const spot = spotOf(state, aim)
  return spot !== null && leftFor(state, spot, aim.product) > 0 && wantOf(visitOf(person), aim.product) !== null && stepsFrom(roadsTo(planOf(state), placesFor(state, aim), 'customers'), person.cell) !== null
}
/**
 * Il prossimo articolo della lista. Di ognuno il ripiano più vicino che ne ha o, se sono tutti vuoti, il più vicino e basta (CL-59); fra gli
 * articoli, il più vicino a piedi (CL-58). `null` se nessuno di quelli che gli mancano ha un ripiano a cui si arriva.
 */
function nextOnList(state: State, person: PersonState): AimState | null {
  const found = nearestTo(person, state, visitOf(person).list.flatMap(({ product, went }) => {
    const full = went === null ? stockedWith(state, product) : []
    return nearestTo(person, state, full.length > 0 || went !== null ? full : shelvesFor(state, product)) ?? []
  }))
  return found && aimAt(found)
}

// ---------------------------------------------------------------- davanti al ripiano, e senza un ripiano

/** Prende ciò che c'è (CL-63), oppure si accorge che manca o che costa troppo (CL-50, CL-51, CL-59, CL-149). */
function deedAt(state: State, person: PersonState, aim: AimState): Doing {
  const visit = visitOf(person), { product, shelf } = aim, spot = spotOf(state, aim), want = wantOf(visit, product)
  if (!spot || !want) throw new Error(`clienti: ${person.id} non sa che cosa cercare davanti al ripiano ${shelf} di ${aim.furniture}`)
  const place = { at: 'onShelf', furniture: aim.furniture, shelf } as const, facing = facingTo(spot.furniture, person.cell)
  const miss = (went: Missing['went']): Doing => doing(state, { kind: 'miss', product, went, price: went === 'missing' ? null : price, place }, facing)
  const left = leftFor(state, spot, product), price = priceOf(state, product)
  if (left < 1) return miss('missing')
  const units = Math.min(want.units, left), verdict = verdictOf(state, visit, { ...want, units }, price)
  return verdict === 'takes' ? doing(state, { kind: 'pick', product, units, price, place }, facing) : miss(verdict)
}

/** Gli articoli che restano non hanno un ripiano: si accorge che mancano lì dove si trova, ma prima entra (CL-59). Se non ne restano, ha finito. */
function seekNothing(state: State, person: PersonState): void {
  const visit = visitOf(person), article = visit.list.find(({ went }) => went === null), plan = planOf(state)
  if (!article || walksOutOver(state, visit)) return finishList(state, person)
  if (roomUse(plan, person.cell) === 'outside') {
    person.goal = arrivalFrom(roadsTo(plan, insideDoors(plan), 'customers'), person.cell, person.heading)
    if (stepOn(state, person)) return
  }
  if ((visit.browse !== null || isLost(visit)) && looksAround(state, person)) return
  const miss = { kind: 'miss', product: article.product, went: 'missing', price: null, place: null } as const
  // chi ha fatto il giro lo sa già: non si ferma un minuto per ognuno (CL-147)
  if (visit.browse !== null) {
    finishShopping(state, person, miss)
    return goShopping(state, person)
  }
  begin(state, person, doing(state, miss, person.facing))
}
/**
 * Ha guardato tutta la lista, o la lascia a metà (CL-53). Con qualcosa da pagare va alla cassa. Senza niente se ne va, con una causa sola
 * (CL-97). 💡 Chi lascia tutto e ha già preso qualcosa, per ora paga quello: la spesa lasciata a terra arriva con CL-101.
 */
function finishList(state: State, person: PersonState): void {
  const visit = visitOf(person)
  thinkOfList(state, visit)
  if (visit.taken.length > 0) return goToCheckout(state, person)
  giveUp(state, visit)
  goHome(state, person)
  if (wentForNothing(visit)) tellNothing(state, visit)
}

// ---------------------------------------------------------------- alla fine di un gesto

/** Il pezzo passa a lui adesso, una volta sola (ME-05), al prezzo che ha visto (CL-64). Oppure quell'articolo non lo cerca più, o ne cerca uno simile. */
export function finishShopping(state: State, person: PersonState, gesture: Picking | Missing): void {
  const visit = visitOf(person), { product } = gesture, face = faceOf(person), want = wantOf(visit, product)
  if (!want) throw new Error(`clienti: ${person.id} non cercava ${product}`)
  if (gesture.kind === 'pick') {
    takes(state, visit, gesture, want)
    moveUnits(state, { product, units: gesture.units, from: gesture.place, to: { at: 'withCustomer', person: person.id }, by: person.id })
  } else misses(state, person, gesture, want)
  visit.aim = null
  if (faceOf(person) !== face) tell(state, { is: 'mood', at: state.now, who: beside(state).people.of(person.id), face: faceOf(person), hurry: false })
  // sul ripiano c'è di nuovo posto: chi sta portando della merce ci pensa di nuovo
  if (gesture.kind === 'pick') checkTrips(state)
}

function takes(state: State, visit: VisitState, { product, units, price, place }: Picking, want: Want): void {
  const article = visit.list.find((one) => one.product === want.like)
  // ce n'erano meno di quanti ne voleva: l'articolo è trovato, ma quelli che mancano valgono una vendita persa (CL-63)
  if (units < want.units && visit.swap === null) noteLack(state, visit, { product, units: want.units - units, price, place })
  if (visit.swap !== null) {
    visit.swaps.push({ product: visit.swap, instead: product })
    visit.lacked.splice(visit.lacked.findIndex((one) => one.product === visit.swap), 1)
    visit.swap = visit.moment = null
  }
  // dell'acquisto d'impulso nella lista non c'è niente
  if (article) article.went = article.product === product ? 'taken' : 'similar'
  visit.taken.push({ product, units, price })
  if (article) thinkOfPrices(state, visit, product)
}
/** Se era un simile, ci ha provato e basta (CL-52). Se era un articolo della lista, e non era troppo caro per lui comunque, ne cerca uno simile. */
function misses(state: State, person: PersonState, gesture: Missing, want: Want): void {
  const visit = visitOf(person), { product, went, place } = gesture
  if (visit.swap !== null) { visit.swap = null; return }
  const article = visit.list.find((one) => one.product === product)
  if (!article) { visit.impulse = null; return }
  const limit = limitOf(state, visit, want)
  article.went = went
  thinkOfMiss(state, visit, product, went)
  noteMiss(state, visit, gesture, limit)
  if (went === 'without') return
  noteLack(state, visit, { product, units: want.units, price: priceOf(state, product), place })
  if (similarFor(state, person, article)) visit.swap = product
}

/**
 * La pianta è cambiata (CL-138): un gesto va avanti solo se quel ripiano è ancora lì davanti. Se no ci ripensa subito. Chi è alla cassa segue la sua fila, e chi sta pagando finisce (CL-140).
 */
export function shopsAgain(state: State, person: PersonState): void {
  if (!person.gesture || isAtCheckout(state, person) || goesOnHere(state, person, person.gesture)) return
  leaveGesture(state, person)
  setWake(state, 'person', person, state.now)
}
/** Se un gesto si può finire da dove sta. Chi si è accorto di un articolo che non ha nessun ripiano non guarda niente: finisce sempre. */
export function goesOnHere(state: State, person: PersonState, gesture: Gesture): boolean {
  if (gesture.kind === 'miss' && gesture.place === null) return true
  if (isLending(gesture)) return lendsHere(state, person, gesture)
  if (isBrowsing(gesture)) return looksHere(state, person, gesture)
  const { cell, facing, visit } = person, aim = visit?.aim ?? null, spot = aim && spotOf(state, aim)
  return aim !== null && spot !== null && placesFor(state, aim).includes(cell) && facingTo(spot.furniture, cell) === facing
}
