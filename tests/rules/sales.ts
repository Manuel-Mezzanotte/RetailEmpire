// Vendite nelle prove, senza una cassa: servono a chi guarda la merce che esce, i conti o l'esperienza. La fila e il pagamento veri
// (CL-92) hanno le loro.
import { PAPER_BAGS, getProduct } from '../../src/catalog'
import type { State } from '../../src/rules'
import { countOf, moveUnits } from '../../src/rules/goods/move'
import { earn } from '../../src/rules/growth/levels'
import { pay } from '../../src/rules/money/pay'
import type { Line } from '../../src/rules/state'
import type { CatalogId, Cents } from '../../src/shared/basics'

/** Dei pezzi di un prodotto, per uno scontrino o un ordine: al prezzo consigliato, se non se ne dice un altro. */
export const line = (product: CatalogId, units: number, price: Cents = getProduct(product).price): Line => ({ product, units, price })

/** Un cliente paga ciò che ha con sé, tutto insieme, al prezzo consigliato. Se ha delle buste sono quelle della cassa, e non le paga. */
export function payAll(state: State, customer = state.people.find(({ kind }) => kind === 'customer')!): void {
  const all = customer.goods.map(({ product, units }) => ({ product, units })), isBag = ({ product }: { readonly product: CatalogId }): boolean => product === PAPER_BAGS
  for (const { product, units } of all) moveUnits(state, { product, units, from: { at: 'withCustomer', person: customer.id }, to: { at: 'sold' } })
  const lines = all.filter((stack) => !isBag(stack)).map(({ product, units }) => line(product, units))
  pay(state, { kind: 'sale', lines, bags: all.find(isBag)?.units ?? 0 })
  earn(state, 'receipt')
}

/** Uno scontrino e basta: i suoi pezzi, e le sue buste, sono comprati e venduti nello stesso istante, senza un ripiano e senza un cliente. */
export function receipt(state: State, lines: readonly Line[], bags = 0): void {
  for (const { product, units } of bags > 0 ? [...lines, { product: PAPER_BAGS, units: bags }] : lines) {
    const count = countOf(state, product)
    count.bought += units
    count.sold += units
    count.today += units
  }
  pay(state, { kind: 'sale', lines, bags })
  earn(state, 'receipt')
}
