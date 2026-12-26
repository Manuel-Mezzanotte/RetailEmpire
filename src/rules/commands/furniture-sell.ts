// «Vendi»: torna una parte di ciò che si è pagato, e la merce va in magazzino o allo scarico (CO-70…74, CO-76).
import { NOT_SOLD_YET, RESALE } from '../../catalog'
import type { Cents } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { neededAt } from '../goods/incoming'
import { follow, leavingOf } from '../goods/leaving'
import { moveUnits } from '../goods/move'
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

/** Perché non si può vendere; `null` se si può. */
export function whyNotSell(state: State, furniture: FurnitureState): Reason | null {
  if (NOT_SOLD_YET.includes(furniture.model)) return { code: 'impossible' }
  if (furniture.state === 'ghost') return { code: 'sell.onTheWay' }                  // CO-74
  const checkouts = state.furniture.filter(({ model, state: stage }) => stage === 'ready' && isCheckout(model))
  if (state.shop.state !== 'closed' && checkouts.length === 1 && checkouts[0] === furniture) return { code: 'sell.lastCheckout' }   // CO-76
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
    removeFurniture(state, furniture)
  },
})
