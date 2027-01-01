// La scheda di un cliente (SC-65).
import { DAY, getProduct, hours } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { CustomerPage } from '../../../shared/pages/customer'
import type { FakePage } from './index'

const page = 'customer', at = 2 * DAY + hours(10), id = 61, look = 15

/** Ciò che ha preso, al prezzo consigliato: i pezzi dello stesso prodotto insieme, dove ha preso il primo. */
function inventory(pieces: readonly CatalogId[]): Pick<CustomerPage, 'goods' | 'total'> {
  const goods = [...new Set(pieces)].map((product) => {
    const units = pieces.filter((one) => one === product).length
    return { product, units, cost: units * getProduct(product).price }
  })
  return { goods, total: goods.reduce((sum, { cost }) => sum + cost, 0) }
}

export const customer: FakePage<CustomerPage> = {
  /** Ha preso tutta la sua lista: nella fase 1 sono al massimo tre articoli, uno o due pezzi per uno (CL-12). */
  full: { page, at, id, look, ...inventory(['fresh-milk', 'spaghetti']) },
  /** Appena entrato. */
  empty: { page, at, id, look, ...inventory([]) },
  read(shop, { of }) {
    const person = [...shop.people.values()].find(({ look }) => look.kind === 'customer' && look.id === of)
    return person ? { page, at: shop.now, id: person.look.id, look: person.look.look, ...inventory(person.goods) } : null
  },
}
