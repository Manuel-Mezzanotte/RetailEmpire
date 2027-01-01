// «Riporta in magazzino» (ME-51): i pezzi di uno o più ripiani in sala tornano nel retro, due colli per viaggio. Il cartellino resta (ME-49).
import { getFurniture, getGoods } from '../../catalog'
import { toBack, whyNoRoom } from '../goods/back'
import { homesIn } from '../goods/hands'
import { share, sumOf } from '../goods/parts'
import { anew, reservesOf, type Asking } from '../goods/reserved'
import { filledIn, type Filled } from '../goods/shelves'
import { isStorage } from '../goods/storage'
import { holdsBags } from '../plan/kinds'
import { named } from '../plan/names'
import { findById, type Carried, type Part, type PersonState, type State, type Stay, type Trip } from '../state'
import { walkersOf } from '../walk/walk'
import { errand } from './errand'
import type { WorkOf } from './job'

type Work = WorkOf<'takeBack'>

export const takeBack = errand<'takeBack'>({
  check(state, person, work) {
    const furniture = findById(state.furniture, work.furniture)
    if (!furniture) return { code: 'gone' }
    if (furniture.state !== 'ready') return { code: 'notReady', furniture: named(furniture) }
    // un modulo è già nel retro, e le buste di una cassa sono sue (ME-112)
    const isShelf = !isStorage(getFurniture(furniture.model)) && !holdsBags(furniture.model)
    if (!isShelf || work.shelves.length === 0 || work.shelves.some((shelf) => !furniture.shelves[shelf - 1])) return { code: 'impossible' }
    // dal primo dei ripiani scelti, ovunque sia chi lo fa: così ciò che si legge non cambia mentre lui cammina (ME-102)
    const asking = anew(person), its = person.goods.filter(isFrom(work)), all = [...its.map((stack) => ({ ...stack, place: stack.home })), ...filled(state, person, work, asking)].sort((a, b) => shelfOf(a.place) - shelfOf(b.place))
    if (all.length === 0) return { code: 'takeBack.nothing' }
    // ciò che non ci sta resta sul ripiano: per rifiutare non deve starci niente
    if (inBack(state, person, its, asking).length > 0 || nextTrip(state, person, work, asking)) return null
    return whyNoRoom(state, all.map(({ product }) => product), sumOf(all))
  },
  plan: (state, person, work, _toFill, asking) => nextTrip(state, person, work, asking),
  // ciò che ha già in mano è da riportare solo se viene da uno di quei ripiani; il resto prima torna da dove è partito (ME-65)
  places(state, person, work, { goods, asking }) {
    const isIts = isFrom(work)
    return [...homesIn(goods.filter((stack) => !isIts(stack))), ...inBack(state, person, goods.filter(isIts), asking)]
  },
  own: ({ furniture, shelves }) => ({ kind: 'takeBack', furniture, shelves: [...new Set(shelves)].sort((a, b) => a - b) }),
})

const shelfOf = (place: Stay | null): number => (place?.at === 'onShelf' ? place.shelf : 0)
const isFrom = ({ furniture, shelves }: Work) => ({ home }: Carried): boolean => home?.at === 'onShelf' && home.furniture === furniture && shelves.includes(home.shelf)
/** Dove possono andare, nel retro, dei pezzi che ha in mano: un prodotto dopo l'altro (ME-58). */
const inBack = (state: State, person: PersonState, goods: readonly Carried[], asking: Asking): readonly Part[] =>
  [...new Set(goods.map(({ product }) => product))].flatMap((product) => toBack(state, person, { product, units: sumOf(goods.filter((stack) => stack.product === product)) }, asking))

/** I ripiani scelti in cui c'è ancora qualcosa. Se l'arredo non c'è più, nessuno. */
function filled(state: State, person: PersonState, { furniture: id, shelves }: Work, asking: Asking | null): readonly Filled[] {
  const furniture = findById(state.furniture, id)
  return furniture ? filledIn(state, furniture, shelves, reservesOf(state, asking), { cell: person.cell, walkers: walkersOf(person) }) : []
}
/** Il prossimo viaggio: un collo del prodotto del primo ripiano da svuotare, anche da più ripiani; solo i pezzi che nel retro trovano posto. */
function nextTrip(state: State, person: PersonState, work: Work, asking: Asking | null): Trip | null {
  const shelves = filled(state, person, work, asking)
  for (const product of new Set(shelves.map((one) => one.product))) {
    const its = shelves.filter((one) => one.product === product), put = toBack(state, person, { product, units: Math.min(getGoods(product).crate, sumOf(its)) }, asking)
    if (put.length > 0) return { product, take: share(sumOf(put), its), put }
  }
  return null
}
