// La scheda di un prodotto (SC-84).
import { DAY, getFurniture, getGoods, hours, minutes } from '../../../catalog'
import type { ProductPage } from '../../../shared/pages/product'
import { stockIn } from '../reorder'
import { OWNER, holdsOf, named } from '../shop'
import { reserveOf, whereIs } from '../stores'
import { whyNotListed } from '../task-list'
import { whyNotRestock } from '../work'
import type { FakePage } from './index'
import { ALL_BUILT, FOR_ORDER } from './order'
import { tagOf } from './prices'

const page = 'product', at = 2 * DAY + hours(10)
const NOTHING = { dock: 0, stockroom: 0, displayed: 0, soldToday: 0, soldInWeek: 0, carried: 0, withCustomers: 0 } as const
const FRIDGE = { id: 9, model: 'fridge-double-door', number: 1 } as const

export const product: FakePage<ProductPage> = {
  /** Le 48 bottiglie di ME-E4: 24 in viaggio, 8 in magazzino, 10 nel frigo, 6 vendute. */
  full: {
    page, at, product: 'fresh-milk', ...NOTHING, coming: [{ units: 24, arrives: 2 * DAY + hours(10) + minutes(40) }], stockroom: 8, displayed: 10, soldToday: 6, soldInWeek: 31,
    // nessun modulo: contano i tre ripiani, e anche ciò che c'è sopra (ME-105)
    stock: { have: 42, min: 12, max: 24, space: 24, module: false, crates: 0 },
    // in due giorni finiti se ne sono venduti 31: i 42 che ci sono bastano per altri due
    reserve: { worth: { shop: 600, back: 480 }, days: 2, income: 2_480 },
    shelves: [
      { furniture: FRIDGE, shelf: 1, units: 8, holds: 8, assigned: true }, { furniture: FRIDGE, shelf: 2, units: 2, holds: 8, assigned: true },
      { furniture: FRIDGE, shelf: 3, units: 0, holds: 8, assigned: true },
    ],
    price: { cost: 60, advised: 160, price: 160 },
    can: { order: null, restock: null },
  },
  /** Un prodotto che il negozio non ha mai comprato. */
  empty: { page, at, product: 'polenta', ...NOTHING, coming: [], reserve: { worth: { shop: 0, back: 0 }, days: null, income: 0 }, shelves: [], price: { cost: 110, advised: 230, price: 230 }, can: { order: null, restock: { code: 'impossible' } } },

  read(shop, { of }) {
    const id = ALL_BUILT.find((one) => one === of)
    if (id === undefined) return null
    const all = shop.shelves(OWNER), its = all.filter((one) => one.label === id), { dock, stockroom, displayed, carried, withCustomers } = whereIs(shop, id), stock = stockIn(shop)(id)
    return {
      page, at: shop.now, product: id, dock, stockroom, displayed, carried, withCustomers, ...(getGoods(id).department === null ? { soldToday: null, soldInWeek: null } : { soldToday: shop.soldToday(id), soldInWeek: shop.soldInWeek(id) }),
      ...(stock && { stock }), reserve: reserveOf(shop, id),
      coming: shop.deliveries.flatMap(({ goods, arrives }) => goods.filter((one) => one.product === id).map(({ units }) => ({ units, arrives }))),
      // anche quelli in cui resta solo la merce: il cartellino è già di un altro (ME-50)
      shelves: all.filter((one) => one.label === id || (one.units > 0 && one.product === id)).map(({ slot, shelf, label, product: held, units }) => {
        const piece = shop.piece(slot)
        return { furniture: named(piece), shelf, units: held === id ? units : 0, holds: holdsOf(getFurniture(piece.look.model), id), assigned: label === id }
      }),
      price: tagOf(id),
      can: { order: FOR_ORDER.includes(id) ? null : { code: 'impossible' }, restock: whyNotListed(shop, { kind: 'restockProduct', product: id }) ?? whyNotRestock(shop, its) },
    }
  },
}
