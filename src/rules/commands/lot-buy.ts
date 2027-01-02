// Comprare un terreno (CO-15): tutto intero, subito, e per sempre (CO-18). L'asfalto è già compreso (CO-17, CO-126): da adesso ci si costruisce.
import { LOTS } from '../../catalog'
import { canBuy } from '../growth/open'
import { pay } from '../money/pay'
import { checkLot, lotPrice } from '../placement'
import { structureChanged } from '../plan/walls'
import { planOf } from '../plan/plan'
import { whole } from '../saves/shape'
import { rule } from './rule'

export const lotBuy = rule<'lot.buy'>({
  parts: { lot: whole, cost: whole },
  check(state, { lot, cost }) {
    const model = LOTS[lot]?.model
    if (!model || !canBuy(state, model)) return { code: 'impossible' }
    const why = checkLot(planOf(state).structure, lot, state.money.balance), price = lotPrice(LOTS[lot])
    return why ?? (cost === price ? null : { code: 'cost.changed', now: price })
  },
  run(state, { lot }) {
    pay(state, { kind: 'land', amount: 0 - lotPrice(LOTS[lot]), about: LOTS[lot].model })
    state.plan.lots = [...state.plan.lots, lot].sort((a, b) => a - b)
    structureChanged(state)
  },
})
