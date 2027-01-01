// «Assegna prodotto» e «Nessun prodotto»: a un ripiano, a una porta intera o a tutto l'arredo, e ai moduli del magazzino (ME-38, ME-47,
// ME-49). Cambia solo il cartellino: la merce la porta una persona.
import { getFurniture, getGoods, misfit } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { ifLabelled } from '../goods/incoming'
import { setLabel } from '../goods/labels'
import { isStorage } from '../goods/storage'
import { canBuy, leftovers } from '../growth/open'
import { holdsBags } from '../plan/kinds'
import { named } from '../plan/names'
import { list, maybe, whole } from '../saves/shape'
import { product } from '../saves/shared-shapes'
import { findById, getById, type FurnitureState, type State } from '../state'
import { checkTrips } from '../tasks/tasks'
import { rule } from './rule'

/**
 * Perché quei ripiani non possono essere di quel prodotto; `null` se possono. Con `goods` a `null` si parla di togliere il cartellino. I
 * motivi sono nell'ordine di ME-102. Quello di una cassa è delle sue buste, e non si tocca (ME-112). `neededAt`: chi lo chiede più volte di
 * fila ne passa uno solo.
 */
export function whyNotAssign(state: State, furniture: FurnitureState, shelves: readonly number[], goods: CatalogId | null, neededAt = ifLabelled(state)): Reason | null {
  if (shelves.length === 0 || shelves.some((shelf) => !furniture.shelves[shelf - 1]) || holdsBags(furniture.model)) return { code: 'impossible' }
  if (furniture.state !== 'ready') return { code: 'notReady', furniture: named(furniture) }                  // CO-63
  if (goods !== null && !canBuy(state, goods) && !leftovers(state).has(goods)) return { code: 'impossible' }
  const model = getFurniture(furniture.model), why = goods === null ? null : misfit(model, getGoods(goods))
  if (why || !isStorage(model) || state.deliveries.length === 0) return why
  // della merce in viaggio può contare proprio su quel modulo (ME-33)
  const at = neededAt(furniture.id, shelves, goods)
  return at === null ? null : { code: 'shelf.neededAt', at }
}

export const shelfAssign = rule<'shelf.assign'>({
  parts: { furniture: whole, shelves: list(whole), product: maybe(product) },
  check(state, { furniture: id, shelves, product: goods }) {
    const furniture = findById(state.furniture, id)
    return furniture ? whyNotAssign(state, furniture, shelves, goods) : { code: 'gone' }
  },
  run(state, { furniture: id, shelves, product: goods }) {
    const furniture = getById(state.furniture, id, 'l’arredo')
    for (const shelf of shelves) setLabel(state, furniture, shelf, goods)
    checkTrips(state)                              // chi stava portando della merce lì la porta altrove, o la rimette a posto (ME-66)
  },
})
