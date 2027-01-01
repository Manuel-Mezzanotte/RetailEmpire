// «Rifornisci»: dei ripiani di un arredo, o tutti quelli di un prodotto (ME-52, ME-53). Si va a prendere un collo, o due, e li si sistema (ME-58).
import { getFurniture, getGoods } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { nextWith } from '../goods/arrivals'
import { homeless, toBack, whyNoRoom } from '../goods/back'
import { whereIs } from '../goods/count'
import { unitsOf } from '../goods/move'
import { share, sumOf } from '../goods/parts'
import { anew, reservesOf, roomFor, type Asking, type Reserves } from '../goods/reserved'
import { byNeed, isOld, isOpen, labelledFor, labelledIn, sourcesOf, type Labelled, type Start } from '../goods/shelves'
import { isIn, samePlace } from '../goods/stay'
import { isStorage } from '../goods/storage'
import { isAboard } from '../goods/truck'
import { named } from '../plan/names'
import { findById, getById, type Part, type PersonState, type Stack, type State, type Stay, type TaskState, type Trip } from '../state'
import { walkersOf } from '../walk/walk'
import { errand } from './errand'
import { underway } from './list'
import type { Held } from './trips'

export const restock = errand<'restock'>({
  check(state, person, { furniture: id, shelves }) {
    const furniture = findById(state.furniture, id)
    if (!furniture) return { code: 'gone' }
    if (furniture.state !== 'ready') return { code: 'notReady', furniture: named(furniture) }
    if (isStorage(getFurniture(furniture.model)) || shelves.some((shelf) => !furniture.shelves[shelf - 1])) return { code: 'impossible' }
    return whyNotFill(state, person, labelledIn(furniture, shelves))
  },
  toFill: (state, person, work) => inNeed(state, person, chosen(state, work)).map(({ place }) => place),
  plan: (state, person, work, toFill, asking) => nextTrip(state, person, stillToFill(state, { work, toFill }), asking),
  places: (state, person, work, held, toFill) => placesFor(state, person, stillToFill(state, { work, toFill }), held),
  own: ({ furniture, shelves }) => ({ kind: 'restock', furniture, shelves: [...new Set(shelves)].sort((a, b) => a - b) }),
})
/** «Rifornisci tutti»: quelli che hanno il suo cartellino quando lo si chiede. */
export const restockProduct = errand<'restockProduct'>({
  check: (state, person, { product }) => whyNotFill(state, person, labelledFor(state, product)),
  toFill: (state, person, { product }) => inNeed(state, person, labelledFor(state, product)).map(({ place }) => place),
  plan: (state, person, work, toFill, asking) => nextTrip(state, person, stillToFill(state, { work, toFill }), asking),
  places: (state, person, work, held, toFill) => placesFor(state, person, stillToFill(state, { work, toFill }), held),
  own: ({ product }) => ({ kind: 'restockProduct', product }),
})

/**
 * Se qualcuno ci sta già pensando (SC-57): al suo incarico in corso resta da riempire un ripiano di quel prodotto, e la merce c'è, in mano sua o nel
 * retro; oppure il lavoro aspetta, ma il suo collo è già in viaggio (ME-58). Con `furniture` conta solo chi la porta lì: una cassa guarda le sue
 * buste e basta (ME-112).
 */
export const isBringing = (state: State, product: CatalogId, furniture: Id | null = null): boolean => isOnItsWay(state, product, furniture) || underway(state).some((task) => {
  if (!stillToFill(state, { work: task.work, toFill: task.toFill ?? [] }).some(({ label, place }) => label === product && (furniture === null || isIn(place, furniture)))) return false
  const { atDock, inStockroom } = whereIs(state)(product)
  return atDock + inStockroom > 0 || unitsOf(getById(state.people, task.who, 'la persona').goods, product) > 0
})

const isOnItsWay = (state: State, product: CatalogId, furniture: Id | null): boolean =>
  state.tasks.some(({ trips }) => trips.some((trip) => trip.product === product && trip.put.some(({ place }) => place.at === 'onShelf' && (furniture === null || isIn(place, furniture)))))

/** I ripiani di un comando che hanno un cartellino. Se l'arredo non c'è più, nessuno. */
function chosen(state: State, { furniture: id, shelves }: { readonly furniture: Id; readonly shelves: readonly number[] }): readonly Labelled[] {
  const furniture = findById(state.furniture, id)
  return furniture ? labelledIn(furniture, shelves) : []
}
/** Quelli che restano a un incarico, sempre nell'ordine con cui è nato. Uno venduto, o rimasto senza cartellino, si salta (ME-66). */
const stillToFill = (state: State, { work, toFill }: { readonly work: TaskState['work']; readonly toFill: readonly Stay[] }): readonly Labelled[] =>
  toFill.flatMap((place) => (place.at === 'atDock' ? [] : chosen(state, { furniture: place.furniture, shelves: [place.shelf] })))
    .filter(({ label }) => work.kind !== 'restockProduct' || label === work.product)
const startOf = (person: PersonState): Start => ({ cell: person.cell, walkers: walkersOf(person) })
/** A quali manca qualcosa, dal primo da riempire (ME-57). */
const inNeed = (state: State, person: PersonState, shelves: readonly Labelled[], reserves = reservesOf(state, anew(person))): readonly Labelled[] =>
  byNeed(state, shelves.filter((shelf) => isOpen(state, shelf, reserves)), startOf(person))

/** ME-102, dal primo motivo che vale. Dei ripiani senza nemmeno un cartellino non sono una domanda. */
function whyNotFill(state: State, person: PersonState, shelves: readonly Labelled[]): Reason | null {
  if (shelves.length === 0) return { code: 'impossible' }
  const asking = anew(person), reserves = reservesOf(state, asking), from = startOf(person), open = inNeed(state, person, shelves, reserves)
  if (open.length === 0) return { code: 'restock.full' }
  const able = open.filter(({ label }) => unitsOf(person.goods, label) > 0 || sourcesOf(state, label, reserves, from).length > 0)
  if (able.length === 0) return whyNothing(state, open[0].label)
  const stuck = able.flatMap((shelf) => {
    const old = oldGoods(person, shelf), units = homeless(state, person, old, asking)
    return old && units > 0 ? [{ product: old.product, units }] : []
  })
  return stuck.length === able.length ? whyNoRoom(state, stuck.map(({ product }) => product), stuck[0].units) : null
}
/** Nel retro non ce n'è: come nell'avviso (SC-131), la prima consegna che ne porta dice se aspetta sul camion, o a che ora arriva. */
function whyNothing(state: State, product: CatalogId): Reason {
  const next = nextWith(state, product)
  if (!next) return { code: 'restock.nothing', product }
  return isAboard(next) ? { code: 'restock.aboard', product } : { code: 'restock.nothing', product, arrives: next.arrives }
}

/**
 * Il prossimo collo da prendere (ME-58, ME-59): quello che serve al ripiano che viene per primo. Se lì ci sono ancora i pezzi di un altro, il
 * viaggio li riporta indietro (ME-50); se non trovano posto, il ripiano si salta.
 */
function nextTrip(state: State, person: PersonState, shelves: readonly Labelled[], asking: Asking | null): Trip | null {
  const reserves = reservesOf(state, asking), from = startOf(person), open = shelves.filter((shelf) => isOpen(state, shelf, reserves))
  for (const shelf of open) {
    const sources = sourcesOf(state, shelf.label, reserves, from)
    if (sources.length === 0 || homeless(state, person, oldOn(shelf), asking) > 0) continue
    return shelf.product !== null && isOld(shelf) ? freeTrip(state, person, shelf.product, [shelf, ...open], asking) : fillTrip(state, shelf.label, open, sources, reserves)
  }
  return null
}
/** Nei ripiani aperti di quel prodotto, nell'ordine. */
function fillTrip(state: State, product: CatalogId, open: readonly Labelled[], sources: readonly Part[], reserves: Reserves): Trip {
  const rooms = open.filter((shelf) => shelf.label === product).map(({ place }) => ({ place, units: roomFor(state, place, product, reserves) }))
  const units = Math.min(getGoods(product).crate, sumOf(rooms), sumOf(sources))
  return { product, take: share(units, sources), put: share(units, rooms) }
}
/** Svuota il primo ripiano e, se nel collo c'è ancora posto, gli altri che hanno gli stessi pezzi vecchi. */
function freeTrip(state: State, person: PersonState, product: CatalogId, shelves: readonly Labelled[], asking: Asking | null): Trip {
  const { crate } = getGoods(product), going: Labelled[] = []
  for (const shelf of new Set(shelves)) {
    if (shelf.product !== product || !isOld(shelf) || sumOf(going) >= crate) continue
    if (homeless(state, person, { product, units: sumOf(going) + shelf.units }, asking) === 0) going.push(shelf)
  }
  const units = Math.min(crate, sumOf(going))
  return { product, take: share(units, going), put: toBack(state, person, { product, units }, asking) }
}

/** I pezzi di un altro prodotto che ha un ripiano, da portare via prima di riempirlo (ME-50). */
const oldOn = (shelf: Labelled): Stack | null => (shelf.product !== null && isOld(shelf) ? { product: shelf.product, units: shelf.units } : null)
/** Con quelli che chi lo sta svuotando ha già in mano. */
function oldGoods({ goods }: PersonState, shelf: Labelled): Stack | null {
  const inHand = goods.find(({ product, home }) => product !== shelf.label && samePlace(home, shelf.place)) ?? null, old = oldOn(shelf)
  return old ? { ...old, units: old.units + (inHand?.units ?? 0) } : inHand
}

/**
 * Dove può andare ciò che ha già in mano. Se il lavoro è nuovo: nei ripiani scelti, quelli di quel prodotto; nel retro, se è la merce
 * vecchia di uno di loro (ME-65). Se invece la stava portando e qualcosa è cambiato: da un ripiano in un altro qualunque di quel prodotto
 * (ME-66), dal retro in un altro posto del retro (ME-51).
 */
function placesFor(state: State, person: PersonState, shelves: readonly Labelled[], { product, goods, now, asking }: Held): readonly Part[] {
  const [{ home }] = goods, reserves = reservesOf(state, asking), isHome = (place: Stay): boolean => goods.some((stack) => samePlace(stack.home, place))
  const isStocking = now?.put.some(({ place }) => place.at === 'onShelf' && !isHome(place)) ?? false
  const isFreeing = home?.at === 'onShelf' && (now ? !isStocking : shelves.some(({ place }) => samePlace(place, home)))
  const open = now ? (isStocking ? labelledFor(state, product) : []) : shelves.filter(({ label }) => label === product)
  return [
    ...byNeed(state, open, startOf(person)).map(({ place }) => ({ place, units: roomFor(state, place, product, reserves) })),
    ...(isFreeing ? toBack(state, person, { product, units: sumOf(goods) }, asking) : []),
  ]
}
