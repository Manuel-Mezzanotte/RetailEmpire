// Il carico di chi porta merce (ME-58, ME-65): al massimo due colli, ognuno con il suo viaggio e con il suo incarico. Prima si prendono tutti,
// poi si posano. Qui si guarda se vanno ancora bene insieme, e si cerca il secondo.
import { CARRIED_BY_HAND, getGoods } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { handsOf, heldOf, tripsOf } from '../goods/hands'
import { anew } from '../goods/reserved'
import { NO_TRIPS, type PersonState, type State, type TaskState, type Trip } from '../state'
import { claimed } from './errand'
import { carryingFor, toFillFor } from './jobs'
import { tasksOf } from './list'
import { deliver, goesOn, isGoingHome, nextOnTrip } from './trips'

/** I viaggi di ogni suo incarico, nell'ordine della lista. */
type Load = readonly (readonly Trip[])[]

/**
 * I viaggi come devono essere adesso: gli stessi di prima, finché vanno bene. Uno che non va più bene cambia da solo, e gli altri restano com'erano
 * (ME-66). Guarda e basta.
 *
 * `begins`: il primo della lista comincia, o ricomincia, adesso. Se porta merce e non ha ancora un collo suo, ciò che trova in mano lo usa o lo
 * rimette a posto, e i lavori interrotti lo riprenderanno (ME-65). Se invece ha finito i suoi e ne resta uno di un altro, quello si consegna prima
 * di ripartire (ME-58).
 */
export function loadNow(state: State, person: PersonState, begins: boolean): Load {
  const list = tasksOf(state, person), first = list.at(0)
  if (!first) return []
  const carrying = carryingFor(first.work), takesAll = begins && carrying !== null && first.trips.length === 0
  const load = takesAll ? [] : stillGoing(state, person, list.flatMap((task) => task.trips.map((trip) => ({ task, trip }))))
  if (carrying) {
    // un collo rimasto senza lavoro, perché il suo è uscito dalla lista, torna a posto prima di un altro viaggio; l'altro va avanti (ME-65)
    const its = claimed(state, person, carrying, first.work, first.toFill ?? [], { who: person.id, trips: load.map(({ trip }) => trip), but: null, about: null })
    load.push(...its.map((trip) => ({ task: first, trip })))
    // non ha in mano niente, e i viaggi che non vanno più non tengono da parte niente
    const next = load.length === 0 ? carrying.plan(state, person, first.work, first.toFill ?? [], anew(person)) : null
    if (next) load.push({ task: first, trip: next })
  }
  return list.map((task) => {
    const trips = load.filter((one) => one.task === task).map(({ trip }) => trip)
    return trips.length === task.trips.length && trips.every((trip, index) => trip === task.trips[index]) ? task.trips : trips.length === 0 ? NO_TRIPS : trips
  })
}
/** Se non cambierebbe niente. */
export const isSettled = (state: State, person: PersonState): boolean => {
  const now = loadNow(state, person, false)
  return tasksOf(state, person).every(({ trips }, index) => trips === now[index])
}

interface One { readonly task: TaskState; readonly trip: Trip }
/** Ognuno deve andare bene insieme agli altri. Uno che non va più, e di cui in mano non c'è ancora niente, non si fa. */
function stillGoing(state: State, person: PersonState, all: readonly One[]): One[] {
  const load = [...all]
  for (let which = 0; which < load.length;) {
    const { task, trip } = load[which], trips = load.map((one) => one.trip), goes = goesOn(state, person, trips, which), held = heldOf(trip)
    // un secondo collo a cui non si arriva più si lascia dov'è, e il primo va avanti
    if (goes && (held > 0 || load.length === 1 || nextOnTrip(state, person, trip))) { which++; continue }
    const carrying = held > 0 ? carryingFor(task.work) : null
    if (!carrying) { load.splice(which, 1); continue }
    const { product } = trip, its = { product, goods: handsOf(person.goods, trips).of[which], now: trip, asking: { who: person.id, trips, but: which, about: product } }
    load[which++] = { task, trip: deliver(state, its, carrying.places(state, person, task.work, its, task.toFill ?? [])) }
  }
  return load
}

/** Un ingombrante si porta a mano da solo (ME-96). */
function isBulky(product: CatalogId): boolean {
  const goods = getGoods(product)
  return goods.department !== null && goods.carried === 'bulky'
}
/**
 * Il primo collo è appena passato in mano: se ce n'è un altro che ha già il suo posto, si prende anche quello (ME-58). Prima dello stesso incarico,
 * poi di quelli subito dopo nella lista; al primo che non porta merce ci si ferma, perché l'ordine della lista è quello scelto (decisione 94).
 */
export function takeAnother(state: State, person: PersonState): void {
  const load = tripsOf(state, person)
  if (load.length === 0 || load.length >= CARRIED_BY_HAND || load.some(({ product, take }) => take.length > 0 || isBulky(product))) return
  for (const task of tasksOf(state, person)) {
    const carrying = carryingFor(task.work)
    if (!carrying || task.work.kind === 'putBack') return
    const trip = carrying.plan(state, person, task.work, task.toFill ?? toFillFor(state, person, task.work), null)
    if (!trip || isBulky(trip.product) || !nextOnTrip(state, person, trip)) continue
    task.trips = [...task.trips, trip]
    return
  }
}

/** Gli incarichi a cui serve la merce che ha in mano: «Rimetti a posto» li toglie tutti dalla lista (PA-128). Chi la sta già rimettendo a posto no. */
export function carryingNow(state: State, person: PersonState): readonly TaskState[] {
  const list = tasksOf(state, person), trips = tripsOf(state, person), isIts = (trip: Trip): boolean => heldOf(trip) > 0 && !isGoingHome(person, trips, trips.indexOf(trip))
  return list.filter((task) => task.trips.some(isIts))
}
