// Ciò che conviene sapere prima di pagare un ordine (SC-201). Si può pagare lo stesso.
import type { CartPage } from '@/shared/pages/cart'
import { tablet, type Language } from '@/text'

export function warningsOf({ lacking, withoutBags, short, after }: Pick<CartPage, 'lacking' | 'withoutBags' | 'short' | 'after'>, language: Language): string[] {
  const { words } = tablet[language].products, notEnough = { checkout: words.shortCheckout, goods: words.shortGoods, bags: words.shortBags }
  return [
    ...lacking.map((one) => words.lacking(one)),
    ...(withoutBags ? [words.withoutBags] : []),
    // senza un saldo dopo l'ordine non si paga proprio, e il motivo sta sul pulsante
    ...(short && after !== null ? [notEnough[short]({ after })] : []),
  ]
}
