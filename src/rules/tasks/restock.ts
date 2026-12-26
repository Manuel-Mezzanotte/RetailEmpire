// «Rifornisci»: dei ripiani di un arredo, o tutti quelli di un prodotto (ME-52, ME-53). Si va a prendere un collo, e lo si sistema (ME-58).
import { getFurniture, getGoods } from '../../catalog'
import type { CatalogId, Id, Time } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
import { everyStack } from '../goods/count'
import { boardAfterArrivals } from '../goods/incoming'
import { unitsOf } from '../goods/move'
import { share, sumOf } from '../goods/parts'
import { reservesOf, roomFor, type Reserves } from '../goods/reserved'
import { byNeed, isOld, isOpen, labelledFor, labelledIn, sourcesOf, type Labelled, type Start } from '../goods/shelves'
import { isIn, samePlace } from '../goods/stay'
import { isStorage } from '../goods/storage'
import { settle } from '../goods/stow'
import { named } from '../plan/names'
import { findById, getById, type Part, type PersonState, type Stack, type State, type Stay, type Trip } from '../state'
import { walkersOf } from '../walk/walk'
import { errand } from './errand'

export const restock = errand<'restock'>({
  check(state, person, { furniture: id, shelves }) {
    const furniture = findById(state.furniture, id)
    if (!furniture) return { code: 'gone' }
    if (furniture.state !== 'ready') return { code: 'notReady', furniture: named(furniture) }
    if (isStorage(getFurniture(furniture.model)) || shelves.some((shelf) => !furniture.shelves[shelf - 1])) return { code: 'impossible' }
    return whyNotFill(state, person, labelledIn(furniture, shelves))
  },
  plan: (state, person, work) => nextTrip(state, person, chosen(state, work)),
  places: (state, person, work, now) => placesFor(state, person, chosen(state, work), now),
  own: ({ furniture, shelves }) => ({ kind: 'restock', furniture, shelves: [...new Set(shelves)].sort((a, b) => a - b) }),
})
/** «Rifornisci tutti». I ripiani si cercano a ogni viaggio: contano anche quelli assegnati nel frattempo. */
export const restockProduct = errand<'restockProduct'>({
  check: (state, person, { product }) => whyNotFill(state, person, labelledFor(state, product)),
  plan: (state, person, { product }) => nextTrip(state, person, labelledFor(state, product)),
  places: (state, person, { product }, now) => placesFor(state, person, labelledFor(state, product), now),
  own: ({ product }) => ({ kind: 'restockProduct', product }),
})

/**
 * Se qualcuno ci sta già pensando (SC-57): il suo incarico comprende un ripiano di quel prodotto, e la merce c'è, in mano sua o nel retro.
 * Con `furniture` conta solo chi la porta lì: una cassa guarda le sue buste e basta (ME-112).
 */
export function isBringing(state: State, product: CatalogId, furniture: Id | null = null): boolean {
  const shelvesOf = (work: OwnerWork): readonly Labelled[] => (work.kind === 'restock' ? chosen(state, work) : work.kind === 'restockProduct' ? labelledFor(state, work.product) : [])
  return state.tasks.some(({ work, who }) => {
    if (!shelvesOf(work).some(({ label, place }) => label === product && (furniture === null || isIn(place, furniture)))) return false
    return unitsOf(getById(state.people, who, 'la persona').goods, product) > 0 || isInBack(state, product)
  })
}
const isInBack = (state: State, product: CatalogId): boolean =>
  [...everyStack(state)].some((stack) => stack.product === product && (stack.at === 'atDock' || stack.at === 'inStockroom'))

/** Quelli del comando che si possono ancora riempire. Se l'arredo non c'è più, nessuno. */
function chosen(state: State, { furniture: id, shelves }: { readonly furniture: Id; readonly shelves: readonly number[] }): readonly Labelled[] {
  const furniture = findById(state.furniture, id)
  return furniture ? labelledIn(furniture, shelves) : []
}
const startOf = (person: PersonState): Start => ({ cell: person.cell, walkers: walkersOf(person) })

/** ME-102, dal primo motivo che vale. Dei ripiani senza nemmeno un cartellino non sono una domanda. */
function whyNotFill(state: State, person: PersonState, shelves: readonly Labelled[]): Reason | null {
  if (shelves.length === 0) return { code: 'impossible' }
  const reserves = reservesOf(state, person.id), from = startOf(person), open = byNeed(state, shelves.filter((shelf) => isOpen(state, shelf, reserves)), from)
  if (open.length === 0) return { code: 'restock.full' }
  const able = open.filter(({ label }) => unitsOf(person.goods, label) > 0 || sourcesOf(state, label, reserves, from).length > 0)
  if (able.length === 0) return { code: 'restock.nothing', product: open[0].label, ...arrivalOf(state, open[0].label) }
  const stuck = able.map((shelf) => homeless(state, person, oldGoods(person, shelf)))
  return stuck.every((units) => units > 0) ? { code: 'takeBack.noRoom', units: stuck[0] } : null
}
/** L'ora in cui arriva, se è in viaggio. Ciò che è fermo sul camion è già arrivato, e un'ora non ce l'ha più. */
function arrivalOf({ deliveries }: State, product: CatalogId): { readonly arrives?: Time } {
  const times = deliveries.filter(({ wake, goods }) => wake !== null && goods.some((stack) => stack.product === product)).map(({ arrives }) => arrives)
  return times.length > 0 ? { arrives: Math.min(...times) } : {}
}

/**
 * Il prossimo viaggio, a mani vuote: un collo di un prodotto solo (ME-58, ME-59), quello che serve al ripiano che viene per primo. Se lì ci
 * sono ancora i pezzi di un altro, il viaggio li riporta indietro (ME-50); se non trovano posto, il ripiano si salta.
 */
function nextTrip(state: State, person: PersonState, shelves: readonly Labelled[]): Trip | null {
  const reserves = reservesOf(state, person.id), from = startOf(person), open = byNeed(state, shelves.filter((shelf) => isOpen(state, shelf, reserves)), from)
  for (const shelf of open) {
    const sources = sourcesOf(state, shelf.label, reserves, from)
    if (sources.length === 0 || homeless(state, person, oldGoods(person, shelf)) > 0) continue
    return shelf.product !== null && isOld(shelf) ? freeTrip(state, person, shelf.product, [shelf, ...open]) : fillTrip(state, shelf.label, open, sources, reserves)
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
function freeTrip(state: State, person: PersonState, product: CatalogId, shelves: readonly Labelled[]): Trip {
  const { crate } = getGoods(product), going: Labelled[] = []
  for (const shelf of new Set(shelves)) {
    if (shelf.product !== product || !isOld(shelf) || sumOf(going) >= crate) continue
    if (homeless(state, person, { product, units: sumOf(going) + shelf.units }) === 0) going.push(shelf)
  }
  const units = Math.min(crate, sumOf(going))
  return { product, take: share(units, going), put: toBack(state, person, { product, units }) }
}

/** I pezzi di un altro prodotto da portare via prima di riempire un ripiano (ME-50): quelli che ha, e quelli che chi lo sta svuotando ha già in mano. */
function oldGoods({ goods }: PersonState, shelf: Labelled): Stack | null {
  const inHand = goods.find(({ product, home }) => product !== shelf.label && samePlace(home, shelf.place)) ?? null
  if (shelf.product === null || !isOld(shelf)) return inHand
  return { product: shelf.product, units: shelf.units + (inHand?.units ?? 0) }
}
/** Dove si riportano dei pezzi: in magazzino, poi allo scarico (ME-51), nel posto che resta contando la merce in viaggio come già arrivata (ME-33). */
const toBack = (state: State, person: PersonState, { product, units }: Stack): readonly Part[] =>
  settle(boardAfterArrivals(state, person.id), [{ product, units, from: { at: 'carried', person: person.id } }]).moves.map(({ to, units: some }) => ({ place: to, units: some }))
/** Quanti di quei pezzi non troverebbero posto. */
const homeless = (state: State, person: PersonState, goods: Stack | null): number => (goods ? goods.units - sumOf(toBack(state, person, goods)) : 0)

/**
 * Dove può andare ciò che ha già in mano. Se il lavoro è nuovo: nei ripiani scelti, quelli di quel prodotto; nel retro, se è la merce
 * vecchia di uno di loro (ME-65). Se invece la stava portando e qualcosa è cambiato: da un ripiano in un altro qualunque di quel prodotto
 * (ME-66), dal retro in un altro posto del retro (ME-51).
 */
function placesFor(state: State, person: PersonState, shelves: readonly Labelled[], now: Trip | null): readonly Part[] {
  const [{ product, home }] = person.goods, reserves = reservesOf(state, person.id), isHome = (place: Stay): boolean => person.goods.some((stack) => samePlace(stack.home, place))
  const isStocking = now?.put.some(({ place }) => place.at === 'onShelf' && !isHome(place)) ?? false
  const isFreeing = home?.at === 'onShelf' && (now ? !isStocking : shelves.some(({ place }) => samePlace(place, home)))
  const open = now ? (isStocking ? labelledFor(state, product) : []) : shelves.filter(({ label }) => label === product)
  return [
    ...byNeed(state, open, startOf(person)).map(({ place }) => ({ place, units: roomFor(state, place, product, reserves) })),
    ...(isFreeing ? toBack(state, person, { product, units: unitsOf(person.goods, product) }) : []),
  ]
}
