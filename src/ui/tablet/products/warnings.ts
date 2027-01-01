// Ciò che conviene sapere prima di pagare un ordine (SC-201). Si può pagare lo stesso.
import type { CartPage } from '@/shared/pages/cart'
import { tablet, type Language } from '@/text'
import { SUPPLIES } from './groups'

export interface Warning {
  readonly text: string
  /** La voce di «Ordina» dove si rimedia: cliccandolo ci si va, ma nel carrello non entra niente da solo (SC-161). */
  readonly group?: string
}

export function warningsOf({ lacking, withoutBags, short, after }: Pick<CartPage, 'lacking' | 'withoutBags' | 'short' | 'after'>, language: Language): Warning[] {
  const { words } = tablet[language].products, notEnough = { checkout: words.shortCheckout, goods: words.shortGoods, bags: words.shortBags }
  return [
    // lo stesso arredo che manca a sette prodotti si legge una volta sola
    ...[...Map.groupBy(lacking, ({ category }) => category)].map(([category, some]) => ({ text: some.length === 1 ? words.lacking(some[0]) : words.lackingMany({ products: some.length, category }) })),
    ...(withoutBags ? [{ text: words.withoutBags, group: SUPPLIES }] : []),
    // senza un saldo dopo l'ordine non si paga proprio, e il motivo sta sul pulsante
    ...(short && after !== null ? [{ text: notEnough[short]({ after }) }] : []),
  ]
}
