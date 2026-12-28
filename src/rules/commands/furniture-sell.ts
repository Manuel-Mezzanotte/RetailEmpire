// «Vendi»: torna una parte di ciò che si è pagato, e la merce va in magazzino o allo scarico (CO-70…74, CO-76).
import { NOT_SOLD_YET, RESALE, BUILDING_RESALE } from '../../catalog'
import type { CatalogId, Cents, PerMille } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { hasLine } from '../checkout/line'
import { neededAt } from '../goods/incoming'
import { follow, leavingOf } from '../goods/leaving'
import { moveUnits } from '../goods/move'
import { pay } from '../money/pay'
import { share } from '../numbers/share'
import { removeFurniture } from '../plan/furniture'
import { isCheckout, isYard } from '../plan/kinds'
import { whole } from '../saves/shape'
import { findById, getById, type FurnitureState, type State } from '../state'
import { forget } from '../tasks/tasks'
import { rule } from './rule'

/** Quale parte del prezzo pagato torna: il 30% (CO-70), l'80% per ciò che sta sul piazzale (CO-35). */
export const resaleRate = (model: CatalogId): PerMille => (isYard(model) ? BUILDING_RESALE : RESALE)
/** Quanto si incassa. */
export const resaleOf = ({ model, paid }: FurnitureState): Cents => share(paid, resaleRate(model))
/** Se è l'unico arredo pronto di quel genere (CO-75, CO-76). */
export const isOnly = (state: State, furniture: FurnitureState, isOne: (model: CatalogId) => boolean): boolean =>
  furniture.state === 'ready' && isOne(furniture.model) && !state.furniture.some((other) => other !== furniture && other.state === 'ready' && isOne(other.model))

/** Perché non si può vendere; `null` se si può. */
export function whyNotSell(state: State, furniture: FurnitureState): Reason | null {
  if (NOT_SOLD_YET.includes(furniture.model)) return { code: 'impossible' }
  if (hasLine(state, furniture.id)) return { code: 'use.queue' }                     // CO-68
  if (furniture.state === 'ghost') return { code: 'sell.onTheWay' }                  // CO-74
  if (state.shop.state !== 'closed' && isOnly(state, furniture, isCheckout)) return { code: 'sell.lastCheckout' }   // CO-76
  const { left, board } = leavingOf(state, furniture)
  if (left > 0) return { code: 'sell.noRoom', units: left }                          // CO-73
  const at = neededAt(state, board)
  return at === null ? null : { code: 'sell.neededAt', at }                          // ME-33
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
    const { moves } = leavingOf(state, furniture)
    for (const move of moves) if (move.from.at !== 'carried') moveUnits(state, move)
    follow(state, id, moves)
    pay(state, { kind: 'resale', amount: resaleOf(furniture), about: furniture.model })
    forget(state, id)
    removeFurniture(state, furniture)
  },
})
