// Il prezzo di un prodotto (SO-02, SO-05): vale subito dappertutto. Chi ha già preso il pezzo paga quello che ha visto (CL-64).
import { forSale, rangeOf, setPrice } from '../money/prices'
import { whole } from '../saves/shape'
import { product } from '../saves/shared-shapes'
import { rule } from './rule'

export const priceSet = rule<'price.set'>({
  parts: { product, price: whole },
  check(state, { product: id, price }) {
    if (!forSale(state).some((product) => product.id === id)) return { code: 'impossible' }
    const { min, max } = rangeOf(id)
    return price < min || price > max ? { code: 'price.range', min, max } : null      // SO-04
  },
  run(state, { product: id, price }) { setPrice(state, id, price) },
})
