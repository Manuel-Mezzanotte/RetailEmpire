// «Paga»: la merce e il trasporto in una volta sola, e l'ordine parte. Non si cambia e non si annulla (ME-29).
import type { OrderLine } from '../../shared/commands'
import { send } from '../goods/deliveries'
import { billOf, isOrder, planOrder, whyNotPay } from '../goods/order'
import { pay } from '../money/pay'
import { list, object, whole } from '../saves/shape'
import { product } from '../saves/shared-shapes'
import { newId } from '../state'
import { rule } from './rule'

export const goodsOrder = rule<'goods.order'>({
  parts: { lines: list(object<OrderLine>({ product, crates: whole })), cost: whole },
  check(state, { lines, cost }) {
    if (!isOrder(state, lines)) return { code: 'impossible' }
    const { total } = billOf(lines)
    return whyNotPay(state, planOrder(state, lines), total) ?? (cost === total ? null : { code: 'cost.changed', now: total })
  },
  run(state, { lines }) {
    const { transport, total } = billOf(lines), order = newId(state)
    pay(state, { kind: 'goods', amount: 0 - total, transport, about: order })
    send(state, order, lines)
    return order
  },
})
