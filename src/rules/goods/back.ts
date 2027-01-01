// Dove torna la merce che si riporta nel retro (ME-51), e quanta non ci starebbe. Guarda e basta.
import { getFurniture, getGoods, misfit } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import type { Part, PersonState, Stack, State } from '../state'
import { boardAfterArrivals } from './incoming'
import { sumOf } from './parts'
import type { Asking } from './reserved'
import { racksOf } from './storage'
import { settle } from './stow'

/** In magazzino, poi allo scarico, nel posto che resta contando la merce in viaggio come già arrivata (ME-33). */
export const toBack = (state: State, person: PersonState, { product, units }: Stack, asking: Asking | null): readonly Part[] =>
  settle(boardAfterArrivals(state, asking), [{ product, units, from: { at: 'carried', person: person.id } }]).moves.map(({ to, units: some }) => ({ place: to, units: some }))
/** Quanti di quei pezzi non troverebbero posto. */
export const homeless = (state: State, person: PersonState, goods: Stack | null, asking: Asking | null): number => (goods ? goods.units - sumOf(toBack(state, person, goods, asking)) : 0)

/**
 * Perché dei pezzi non vanno nel retro (ME-102). Il primo prodotto che lì non ha nemmeno uno scaffale fatto per lui dice quale serve: «non
 * c'è posto» farebbe cercare il posto dov'è libero, e il latte non ci andrebbe lo stesso. Se per tutti ce n'è uno, manca il posto.
 */
export function whyNoRoom(state: State, products: Iterable<CatalogId>, units: number): Reason {
  const racks = racksOf(state).map(({ model }) => getFurniture(model))
  for (const product of products) {
    const goods = getGoods(product)
    if (!racks.some((rack) => misfit(rack, goods) === null)) return { code: 'rack.needed', product, keeps: goods.keeps }
  }
  return { code: 'takeBack.noRoom', units }
}
