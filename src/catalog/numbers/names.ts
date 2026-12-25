// Chi in negozio ha un nome più corto di quello del catalogo (cap. 2).
import type { CatalogId } from '../../shared/basics'
import type { Names } from '../../shared/catalog'

const CHECKOUT: Names = { it: 'Cassa', en: 'Checkout' }
const SELF_CHECKOUT: Names = { it: 'Cassa automatica', en: 'Self-checkout' }

/**
 * Il nome corto, per chi ce l'ha; per gli altri vale `nameOf`. Arredi con lo stesso nome hanno una numerazione sola: per questo
 * sta qui, dove lo leggono sia le regole, che danno il numero, sia i testi, che scrivono il nome.
 */
export const SHORT_NAMES: Readonly<Record<CatalogId, Names | undefined>> = {   // CO-123
  'checkout-compact': CHECKOUT, 'checkout-belt-short': CHECKOUT, 'checkout-belt-long': CHECKOUT, 'checkout-express': CHECKOUT,
  'self-checkout-single': SELF_CHECKOUT, 'self-checkout-island': SELF_CHECKOUT,
  'restocking-cart': { it: 'Carrello', en: 'Cart' },
}
