// «Porta in magazzino»: i colli dello scarico entrano nei moduli, uno per viaggio, finché ce ne sta (ME-46, ME-58).
import { getGoods } from '../../catalog'
import { whyNoRoom } from '../goods/back'
import { boardAfterArrivals } from '../goods/incoming'
import { merged, share, sumOf } from '../goods/parts'
import { reservesOf, unitsFree } from '../goods/reserved'
import { settle, type Board } from '../goods/stow'
import type { Part, PersonState, Stack, State, Trip } from '../state'
import { errand } from './errand'

export const store = errand<'store'>({
  check(state, person) {
    const held = fromDock(person), waiting = [...held, ...cratesFree(state, person)]
    if (waiting.length === 0) return { code: 'store.nothing' }
    if (inside(modulesFor(state, person), person, held).length > 0 || nextTrip(state, person)) return null
    return whyNoRoom(state, waiting.map(({ product }) => product), sumOf(waiting))
  },
  plan: nextTrip,
  /** Ciò che viene dallo scarico entra; ciò che era in un modulo ci torna. Se è lo stesso si posano insieme. */
  places(state, person) {
    const homes = person.goods.flatMap(({ home, units }) => (home?.at === 'inStockroom' ? [{ place: home, units }] : []))
    return merged([...homes, ...inside(modulesFor(state, person), person, fromDock(person))])
  },
  own: () => ({ kind: 'store' }),
})

/**
 * Il prossimo collo: quello del primo posto dello scarico che ha dove andare, anche solo in parte (ME-41). I suoi pezzi si prendono dal
 * posto che ne ha di meno, che così si libera (ME-56).
 */
function nextTrip(state: State, person: PersonState): Trip | null {
  const crates = cratesFree(state, person), modules = modulesFor(state, person)
  for (const product of new Set(crates.map((one) => one.product))) {
    const same = crates.filter((one) => one.product === product).sort((a, b) => a.units - b.units)
    const put = inside(modules, person, [{ product, units: Math.min(getGoods(product).crate, sumOf(same)) }])
    if (put.length > 0) return { product, take: share(sumOf(put), same), put }
  }
  return null
}
/** I posti dello scarico, con i pezzi che nessun altro sta andando a prendere. */
function cratesFree(state: State, person: PersonState): readonly (Part & Stack)[] {
  const reserves = reservesOf(state, person.id)
  return state.dock.flatMap((spot, crate) => {
    const place = { at: 'atDock', crate } as const, units = spot ? unitsFree(state, place, spot.product, reserves) : 0
    return spot && units > 0 ? [{ place, product: spot.product, units }] : []
  })
}
/** Ciò che ha già in mano e che veniva da lì: basta portarlo dentro (ME-65). */
const fromDock = ({ goods }: PersonState): readonly Stack[] => goods.filter(({ home }) => home?.at === 'atDock')

/** I moduli, con il posto che resta contando la merce in viaggio come già arrivata (ME-33). */
const modulesFor = (state: State, person: PersonState): Board => boardAfterArrivals(state, person.id).filter(({ stockroom }) => stockroom)
/** Dove entrano dei pezzi, e quanti per posto (ME-40). Ciò che non ci sta non c'è. */
const inside = (modules: Board, { id }: PersonState, goods: readonly Stack[]): readonly Part[] =>
  merged(settle(modules, goods.map(({ product, units }) => ({ product, units, from: { at: 'carried', person: id } }))).moves.map(({ to, units }) => ({ place: to, units })))
