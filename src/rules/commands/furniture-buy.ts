// Il clic che compra un arredo (CO-42): si paga una volta sola, e lo spazio è suo da subito.
import { FURNITURE, getFurniture } from '../../catalog'
import { canBuy } from '../growth/open'
import { pay } from '../money/pay'
import { checkPlacement } from '../placement'
import { addFurniture } from '../plan/furniture'
import { planOf } from '../plan/plan'
import { waitingFor } from '../plan/waiting'
import { named, whole } from '../saves/shape'
import { place } from '../saves/shared-shapes'
import { rule } from './rule'

export const furnitureBuy = rule<'furniture.buy'>({
  parts: { model: named(FURNITURE), place, cost: whole },
  check(state, { model, place, cost }) {
    if (!canBuy(state, model)) return { code: 'impossible' }
    const { price } = getFurniture(model)
    // CO-54: i soldi per ultimi. Un prezzo diverso da quello letto si dice solo se il resto va bene (SC-07)
    return checkPlacement(planOf(state), { model }, place, state.money.balance) ?? (cost === price ? null : { code: 'cost.changed', now: price })
  },
  run(state, { model, place }) {
    const { price } = getFurniture(model), { building } = waitingFor(model)
    pay(state, { kind: 'furniture', amount: 0 - price, about: model })
    return addFurniture(state, { model, place, paid: price, state: building === 0 ? 'ready' : 'ghost' }).id
  },
})
