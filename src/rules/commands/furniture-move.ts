// «Sposta»: una sagoma, un pacco o un arredo pronto, gratis e subito (CO-60, CO-64, CO-65).
import { NOT_SOLD_YET } from '../../catalog'
import type { Reason } from '../../shared/reasons'
import { hasLine } from '../checkout/line'
import { checkPlacement } from '../placement'
import { moveFurniture } from '../plan/furniture'
import { planOf } from '../plan/plan'
import { whole } from '../saves/shape'
import { place } from '../saves/shared-shapes'
import { findById, getById, type FurnitureState, type State } from '../state'
import { rule } from './rule'

/** Perché quell'arredo non si può spostare da nessuna parte; `null` se si può. È ciò che spegne il pulsante, prima di scegliere il posto. */
export function whyNotMove(state: State, furniture: FurnitureState): Reason | null {
  // ciò che c'è già sul piazzale si sposta e si toglie dalla fase 2
  if (NOT_SOLD_YET.includes(furniture.model)) return { code: 'impossible' }
  return hasLine(state, furniture.id) ? { code: 'use.queue' } : null                 // CO-68
}

export const furnitureMove = rule<'furniture.move'>({
  parts: { furniture: whole, place },
  check(state, { furniture: id, place }) {
    const furniture = findById(state.furniture, id)
    if (!furniture) return { code: 'gone' }
    return whyNotMove(state, furniture) ?? checkPlacement(planOf(state), { model: furniture.model, moving: id }, place, state.money.balance)
  },
  run(state, { furniture, place }) { moveFurniture(state, getById(state.furniture, furniture, 'l’arredo'), place) },
})
