// I viaggi di chi porta merce (docs/tecnica/regole.md, 10): si decide tutto prima di partire (ME-06), e strada facendo si guarda se va
// ancora bene. Come si fa un viaggio è uguale per ogni lavoro; quale viaggio fare lo dice il lavoro.
import { CARRY_TIMES, PAPER_BAGS, getGoods } from '../../catalog'
import type { CatalogId, Time } from '../../shared/basics'
import { lookAgain } from '../checkout/line'
import { cratesFor } from '../goods/count'
import { moveUnits, unitsOf } from '../goods/move'
import { share, sumOf } from '../goods/parts'
import { pickedFrom, reservesOf, roomFor } from '../goods/reserved'
import { capacityOf, contentsOf, samePlace } from '../goods/stay'
import { isBehindDoor } from '../goods/storage'
import { cellsBySpot, cellsForShelf, facingDock, facingTo } from '../plan/access'
import { planOf, type Walkers } from '../plan/plan'
import { arrivalFrom, roadsTo } from '../plan/roads'
import { findById, getById, type Carried, type Gesture, type Handling, type Part, type PersonState, type State, type Stay, type TaskState, type Trip } from '../state'
import { walkersOf } from '../walk/walk'
import type { Next } from './job'
import { tasksOf } from './list'

// ---------------------------------------------------------------- va ancora bene?

/** Quanti dei pezzi che ha in mano sono partiti da lì: il posto per loro c'è sempre (ME-07). */
const fromThere = ({ goods }: PersonState, product: CatalogId, place: Stay): number =>
  goods.reduce((sum, stack) => (stack.product === product && samePlace(stack.home, place) ? sum + stack.units : sum), 0)

/** Se il viaggio si può ancora fare com'è. */
export function goesOn(state: State, person: PersonState, { product, take, put }: Trip): boolean {
  const reserves = reservesOf(state, person.id)
  const isThere = ({ place, units }: Part): boolean => {
    const there = contentsOf(state, place)
    // da un ripiano in sala nel frattempo può aver comprato qualcuno: basta che ne resti uno (ME-51), oltre a quelli che uno sta prendendo
    return there?.product === product && there.units - pickedFrom(state, place) >= (place.at === 'onShelf' ? 1 : units)
  }
  return put.length > 0 && sumOf(put) === unitsOf(person.goods, product) + sumOf(take) && take.every(isThere)
    && put.every(({ place, units }) => units <= fromThere(person, product, place) || units <= roomFor(state, place, product, reserves))
}

/**
 * Il viaggio di chi ha già della merce in mano: la porta e basta, il resto del carico lo prenderà dopo. Prima ciò che di `now` va ancora
 * bene, poi i posti dati; i pezzi che avanzano tornano da dove sono partiti (ME-65, ME-66), gli ultimi presi per primi.
 */
export function deliver(state: State, person: PersonState, now: Trip | null, places: readonly Part[]): Trip {
  const { goods } = person, { product } = goods[0], reserves = reservesOf(state, person.id)
  const kept = now?.product === product
    ? now.put.map(({ place, units }) => ({ place, units: Math.min(units, Math.max(fromThere(person, product, place), roomFor(state, place, product, reserves))) })) : []
  return { product, take: [], put: share(unitsOf(goods, product), [...kept, ...places, ...homesOf(goods.toReversed())]) }
}
/** Se sta solo rimettendo a posto ciò che ha in mano (ME-65): il primo posto a cui va è quello da cui l'ha preso. */
export const isGoingHome = ({ goods }: PersonState, { put: [{ place }] }: Trip): boolean => goods.some(({ home }) => samePlace(home, place))
/** Da dove vengono dei pezzi che qualcuno ha in mano: lì il loro posto c'è sempre (ME-07). */
export const homesOf = (goods: readonly Carried[]): readonly Part[] => goods.flatMap(({ home, units }) => (home === null ? [] : [{ place: home, units }]))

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
export function handOver(state: State, person: PersonState, task: TaskState, { kind, product, parts }: Handling): void {
  const { trip } = task, hands = { at: 'carried', person: person.id } as const, isDone = ({ place }: Part): boolean => parts.some((part) => samePlace(part.place, place))
  if (!trip) throw new Error(`incarichi: la persona ${person.id} ha in mano «${kind}» senza un viaggio`)
  let fewer = 0
  for (const { place, units } of parts) {
    // di un ripiano in sala, ciò che i clienti non hanno preso nel frattempo, e che nessuno sta prendendo adesso (ME-51)
    const some = kind === 'put' ? units : Math.min(units, (contentsOf(state, place)?.units ?? 0) - pickedFrom(state, place))
    if (some > 0) moveUnits(state, { product, units: some, ...(kind === 'put' ? { from: hands, to: place } : { from: place, to: hands }), by: person.id })
    fewer += units - some
  }
  const take = kind === 'take' ? trip.take.filter((part) => !isDone(part)) : trip.take, put = kind === 'put' ? trip.put.filter((part) => !isDone(part)) : trip.put
  const left = share(sumOf(put) - fewer, put)
  task.trip = left.length > 0 ? { product, take, put: left } : null
  if (kind === 'put') for (const { place } of parts) closeShelf(state, place, product)
  if (person.goods.length === 0) for (const one of tasksOf(state, person)) one.carries = false
  if (kind === 'put' && product === PAPER_BAGS) lookAgain(state)      // una cassa che era senza buste riparte (CL-160)
}
/** Un ripiano arrivato in cima è finito: nessun incarico già dato ci torna, anche se poi un cliente ne prende (ME-54). */
function closeShelf(state: State, place: Stay, product: CatalogId): void {
  const there = contentsOf(state, place)
  if (there?.label !== product || there.units < capacityOf(state, place, product)) return
  for (const task of state.tasks) task.toFill &&= task.toFill.filter((shelf) => !samePlace(shelf, place))
}
