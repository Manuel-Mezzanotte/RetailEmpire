// Come si chiama un arredo: il nome del catalogo più il suo numero, uguale in schede, messaggi e cartelli (CO-123).
import { nameOf } from '../catalog'
import type { CatalogId, Named } from '../shared/basics'
import type { Names } from '../shared/catalog'
import type { Language } from './format'

const CHECKOUT: Names = { it: 'Cassa', en: 'Checkout' }
const SELF_CHECKOUT: Names = { it: 'Cassa automatica', en: 'Self-checkout' }

/** Casse e carrelli hanno un nome più corto di quello del catalogo. */
const SHORT: Readonly<Partial<Record<CatalogId, Names>>> = {
  'checkout-compact': CHECKOUT, 'checkout-belt-short': CHECKOUT, 'checkout-belt-long': CHECKOUT, 'checkout-express': CHECKOUT,
  'self-checkout-single': SELF_CHECKOUT, 'self-checkout-island': SELF_CHECKOUT,
  'restocking-cart': { it: 'Carrello', en: 'Cart' },
}

/** «Cassa 1», «Frigorifero a una porta 1», e anche «Scala fissa 1»: la struttura ha un numero come gli arredi. */
export const furnitureName = ({ model, number }: Pick<Named, 'model' | 'number'>, language: Language): string =>
  `${(SHORT[model] ?? nameOf(model))[language]} ${number}`
