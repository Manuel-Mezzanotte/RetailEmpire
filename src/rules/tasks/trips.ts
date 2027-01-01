// Il viaggio di un collo (docs/tecnica/regole.md, 10): si decide tutto prima di andare a prenderlo (ME-06), e strada facendo si guarda se va
// ancora bene. Come si fa un viaggio è uguale per ogni lavoro; quale viaggio fare lo dice il lavoro, e quanti insieme lo dice loads.ts.
import { CARRY_TIMES, PAPER_BAGS, getGoods } from '../../catalog'
import type { CatalogId, Time } from '../../shared/basics'
import { lookAgain } from '../checkout/line'
import { cratesFor } from '../goods/count'
import { handsOf, homesIn, unitsFrom } from '../goods/hands'
import { moveUnits } from '../goods/move'
import { share, sumOf } from '../goods/parts'
import { pickedFrom, reservesOf, roomFor, type Asking, type Reserves } from '../goods/reserved'
import { capacityOf, contentsOf, samePlace } from '../goods/stay'
import { isBehindDoor } from '../goods/storage'
import { cellsBySpot, cellsForShelf, facingDock, facingTo } from '../plan/access'
import { planOf, type Walkers } from '../plan/plan'
import { arrivalFrom, roadsTo } from '../plan/roads'
import { findById, getById, type Carried, type Gesture, type Handling, type Part, type PersonState, type State, type Stay, type Trip } from '../state'
import { walkersOf } from '../walk/walk'
import type { Next } from './job'
import { crateNow } from './list'

// ---------------------------------------------------------------- va ancora bene?

/** Dei pezzi che ha già in mano, di un prodotto solo, e che devono trovare un posto. */
export interface Held {
  readonly product: CatalogId
  readonly goods: readonly Carried[]
  /** Il viaggio che stavano facendo, e che non va più bene (ME-66); `null` se non sono di nessuno, e li prende chi comincia adesso (ME-65). */
  readonly now: Trip | null
  /** Chi li porta, e gli altri suoi viaggi: ciò che tengono da parte non si tocca. */
  readonly asking: Asking
}

/**
 * Quanti pezzi di un collo può tenere un posto: quelli che vengono da lì ci tornano sempre (ME-07). Nel retro il loro posto è già contato a parte; un
 * ripiano in sala che ha svuotato lui invece è libero per tutti i pezzi di quel collo (reserved.ts).
 */
function mostIn(state: State, goods: readonly Carried[], place: Stay, product: CatalogId, reserves: Reserves): number {
  const own = unitsFrom(goods, place), room = roomFor(state, place, product, reserves)
  return place.at === 'onShelf' ? Math.max(own, room) : own + Math.max(0, room)
}

/** Se il viaggio `which` di quelli dati si può ancora fare com'è, insieme agli altri. */
export function goesOn(state: State, person: PersonState, trips: readonly Trip[], which: number): boolean {
  const { product, take, put } = trips[which], goods = handsOf(person.goods, trips).of[which]
  const reserves = reservesOf(state, { who: person.id, trips, but: which, about: product })
  const isThere = ({ place, units }: Part): boolean => {
    const there = contentsOf(state, place)
    // da un ripiano in sala nel frattempo può aver comprato qualcuno: basta che ne resti uno (ME-51), oltre a quelli che uno sta prendendo
    return there?.product === product && there.units - pickedFrom(state, place) >= (place.at === 'onShelf' ? 1 : units)
  }
  return put.length > 0 && take.every(isThere) && put.every(({ place, units }) => units <= mostIn(state, goods, place, product, reserves))
}

/**
 * Il viaggio di un collo che è già in mano: lo porta e basta, ciò che mancava lo prenderà dopo. Prima i posti di adesso che vanno ancora bene,
 * poi quelli dati; i pezzi che avanzano tornano da dove sono partiti (ME-65, ME-66), gli ultimi presi per primi.
 */
export function deliver(state: State, { product, goods, now, asking }: Held, places: readonly Part[]): Trip {
  const reserves = reservesOf(state, asking)
  const kept = now ? now.put.map(({ place, units }) => ({ place, units: Math.min(units, mostIn(state, goods, place, product, reserves)) })) : []
  return { product, take: [], put: share(sumOf(goods), [...kept, ...places, ...homesIn(goods.toReversed())]) }
}
/** Se sta solo rimettendo a posto quel collo (ME-65): il primo posto a cui va è quello da cui l'ha preso. */
export const isGoingHome = ({ goods }: PersonState, trips: readonly Trip[], which: number): boolean => unitsFrom(handsOf(goods, trips).of[which], trips[which].put[0].place) > 0

// ---------------------------------------------------------------- un gesto dopo l'altro

/** Le caselle da cui si arriva a un posto: per un ripiano o un modulo PA-124, per un collo allo scarico ME-104. */
function cellsFor(state: State, place: Stay, walkers: Walkers): readonly number[] {
  const plan = planOf(state), furniture = place.at === 'atDock' ? null : findById(state.furniture, place.furniture)
  return place.at === 'atDock' ? cellsBySpot(plan, place.crate) : furniture ? cellsForShelf(plan, furniture, place.shelf, walkers) : []
}

/**
 * Che cosa fare adesso: prima tutto ciò che c'è da prendere, poi tutto ciò che c'è da posare, dalla prima voce. In una fermata sola si fa
 * tutto ciò a cui si arriva da lì; in sala però si sistema un ripiano per volta (ME-63).
 */
export function nextOnTrip(state: State, person: PersonState, { product, take, put }: Trip): Next {
  const walkers = walkersOf(person), kind = take.length > 0 ? 'take' : 'put', parts = kind === 'take' ? take : put, [first] = parts
  const cell = arrivalFrom(roadsTo(planOf(state), cellsFor(state, first.place, walkers), walkers), person.cell, person.heading)
  if (cell === null) return null
  if (cell !== person.cell) return { go: cell }
  const isStocking = ({ place }: Part): boolean => kind === 'put' && place.at === 'onShelf'
  const here = isStocking(first) ? [first] : parts.filter((part) => !isStocking(part) && cellsFor(state, part.place, walkers).includes(cell))
  const gesture: Handling = { kind, product, parts: here }
  return { gesture, facing: first.place.at === 'atDock' ? facingDock(planOf(state), cell, first.place.crate) : facingTo(getById(state.furniture, first.place.furniture, 'l’arredo'), cell), lasts: lastsFor(state, gesture) }
}

/** Se sta prendendo o posando della merce. */
export const isHandling = (gesture: Gesture): gesture is Handling => gesture.kind === 'take' || gesture.kind === 'put'
/** ME-63. */
function lastsFor(state: State, { kind, product, parts }: Handling): Time {
  const { crate, shelf, each, bulk, swingDoor } = CARRY_TIMES, units = sumOf(parts)
  const doors = parts.filter(({ place }) => place.at === 'onShelf' && isBehindDoor(getById(state.furniture, place.furniture, 'l’arredo').model, place.shelf)).length * swingDoor
  if (kind === 'put' && parts[0].place.at === 'onShelf') return shelf + Math.ceil((units * getGoods(product).size) / bulk) * each + doors
  return cratesFor(product, units) * crate + doors
}

/** Il gesto è finito: i pezzi passano di mano (ME-04), e dal viaggio si toglie ciò che è fatto. */
export function handOver(state: State, person: PersonState, { kind, product, parts }: Handling): void {
  const crate = crateNow(state, person), hands = { at: 'carried', person: person.id } as const, isDone = ({ place }: Part): boolean => parts.some((part) => samePlace(part.place, place))
  if (crate?.trip.product !== product) throw new Error(`incarichi: la persona ${person.id} ha in mano «${kind}» di ${product} senza un viaggio`)
  const { task, trip } = crate
  let fewer = 0
  for (const { place, units } of parts) {
    // di un ripiano in sala, ciò che i clienti non hanno preso nel frattempo, e che nessuno sta prendendo adesso (ME-51)
    const some = kind === 'put' ? units : Math.min(units, (contentsOf(state, place)?.units ?? 0) - pickedFrom(state, place))
    if (some > 0) moveUnits(state, { product, units: some, ...(kind === 'put' ? { from: hands, to: place } : { from: place, to: hands }), by: person.id })
    fewer += units - some
  }
  const take = kind === 'take' ? trip.take.filter((part) => !isDone(part)) : trip.take, put = kind === 'put' ? trip.put.filter((part) => !isDone(part)) : trip.put
  const left = share(sumOf(put) - fewer, put)
  task.trips = task.trips.flatMap((one) => (one !== trip ? [one] : left.length > 0 ? [{ product, take, put: left }] : []))
  if (kind === 'put') for (const { place } of parts) closeShelf(state, place, product)
  if (kind === 'put' && product === PAPER_BAGS) lookAgain(state)      // una cassa che era senza buste riparte (CL-160)
}
/** Un ripiano arrivato in cima è finito: nessun incarico già dato ci torna, anche se poi un cliente ne prende (ME-54). */
function closeShelf(state: State, place: Stay, product: CatalogId): void {
  const there = contentsOf(state, place)
  if (there?.label !== product || there.units < capacityOf(state, place, product)) return
  for (const task of state.tasks) task.toFill &&= task.toFill.filter((shelf) => !samePlace(shelf, place))
}
