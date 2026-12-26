// «Vendi»: torna una parte di ciò che si è pagato, e la merce va in magazzino o allo scarico (CO-70…74, CO-76).
import { NOT_SOLD_YET, RESALE, getFurniture } from '../../catalog'
import type { Cents } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { moveUnits } from '../goods/move'
import { isStorage } from '../goods/storage'
import { stow, type Stowing } from '../goods/stow'
import { pay } from '../money/pay'
import { share } from '../numbers/share'
import { removeFurniture } from '../plan/furniture'
import { isCheckout, isYard } from '../plan/kinds'
import { backFor } from '../plan/structure'
import { whole } from '../saves/shape'
import { findById, getById, type FurnitureState, type State } from '../state'
import { rule } from './rule'

/** Quanto si incassa: il 30% del prezzo pagato (CO-70), la metà per ciò che sta sul piazzale (CO-35). */
export const resaleOf = ({ model, paid }: FurnitureState): Cents => (isYard(model) ? backFor(paid) : share(paid, RESALE))

/** Dove andrà la merce che contiene (CO-72). Un pezzo che non trova posto ferma la vendita. */
export function stowingOf(state: State, { id, model, shelves }: FurnitureState): Stowing {
  const at = isStorage(getFurniture(model)) ? 'inStockroom' : 'onShelf'
  const loads = shelves.flatMap(({ product, units }, index) => (product === null ? [] : [{ product, units, from: { at, furniture: id, shelf: index + 1 } as const }]))
  return stow(state, loads, id)
}

/** Perché non si può vendere; `null` se si può. */
export function whyNotSell(state: State, furniture: FurnitureState): Reason | null {
  if (NOT_SOLD_YET.includes(furniture.model)) return { code: 'impossible' }
  if (furniture.state === 'ghost') return { code: 'sell.onTheWay' }                  // CO-74
  const checkouts = state.furniture.filter(({ model, state: stage }) => stage === 'ready' && isCheckout(model))
  if (state.shop.state !== 'closed' && checkouts.length === 1 && checkouts[0] === furniture) return { code: 'sell.lastCheckout' }   // CO-76
  const { left } = stowingOf(state, furniture)
  return left > 0 ? { code: 'sell.noRoom', units: left } : null                      // CO-73
}

export const furnitureSell = rule<'furniture.sell'>({
  parts: { furniture: whole, value: whole },
  check(state, { furniture: id, value }) {
    const furniture = findById(state.furniture, id)
    if (!furniture) return { code: 'gone' }
    const now = resaleOf(furniture)
    return whyNotSell(state, furniture) ?? (value === now ? null : { code: 'cost.changed', now })
  },
  run(state, { furniture: id }) {
    const furniture = getById(state.furniture, id, 'l’arredo')
    for (const move of stowingOf(state, furniture).moves) moveUnits(state, move)
    pay(state, { kind: 'resale', amount: resaleOf(furniture), about: furniture.model })
    removeFurniture(state, furniture)
  },
})
