// Il clic che compra un arredo (CO-42): si paga una volta sola, e lo spazio è suo da subito.
import { FURNITURE, getFurniture } from '../../catalog'
import type { CatalogId } from '../../shared/basics'
import { canBuy } from '../growth/open'
import { pay } from '../money/pay'
import { checkPlacement } from '../placement'
import { addFurniture } from '../plan/furniture'
import { planOf } from '../plan/plan'
import { waitingFor } from '../plan/waiting'
import { rule } from './rule'

const isFurniture = (id: CatalogId): boolean => FURNITURE.some((model) => model.id === id)

export const furnitureBuy = rule<'furniture.buy'>({
  check(state, { model, place, cost }) {
    if (!isFurniture(model) || !canBuy(state, model)) return { code: 'impossible' }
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
