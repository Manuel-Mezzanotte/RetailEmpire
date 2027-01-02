// Il minimo e il massimo di un prodotto nel retro (ME-68). Valgono da subito, e non muovono merce.
import { whyNotLimits } from '../goods/reorder'
import { whole } from '../saves/shape'
import { product } from '../saves/shared-shapes'
import { rule } from './rule'

export const stockLimits = rule<'stock.limits'>({
  parts: { product, min: whole, max: whole },
  check: whyNotLimits,
  run({ limits }, { product: id, min, max }) {
    const known = limits.findIndex((one) => one.product === id)
    limits.splice(known < 0 ? limits.length : known, known < 0 ? 0 : 1, { product: id, min, max })
  },
})
