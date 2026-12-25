// La scheda di un arredo (SC-60).
import { DAY, getFurniture, hours } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { FurniturePage } from '../../../shared/pages/furniture'
import { OWNER, holdsOf } from '../shop'
import type { FakePage } from './index'

type Shelf = FurniturePage['shelves'][number]
/** Quanto torna vendendo un arredo, su cento (CO-70). */
const RESALE = 30

/** `inShop`: se in negozio c'è della merce da metterci. I motivi sono quelli di ME-102. */
function shelfOf(product: CatalogId | null, units: number, holds: number, how: { readonly missing?: boolean; readonly inShop?: boolean } = {}): Shelf {
  return {
    product, units, holds, missing: how.missing ?? false,
    can: {
      // un ripiano senza prodotto non ha «Rifornisci»: il tablet non lo fa vedere
      restock: product === null ? { code: 'impossible' } : units >= holds ? { code: 'restock.full' } : how.inShop ? null : { code: 'restock.nothing', product },
      assign: null,
      takeBack: units ? null : { code: 'takeBack.nothing' },
    },
  }
}

const FRIDGE = { page: 'furniture', at: 2 * DAY + hours(10), id: 9, model: 'fridge-double-door', number: 1, paid: 125_000, resale: 37_500, can: { move: null, sell: null } } as const

export const furniture: FakePage<FurniturePage> = {
  /** Il frigo disegnato in SC-60, pezzo per pezzo. */
  full: {
    ...FRIDGE, says: { code: 'product.missing', product: 'butter' }, coming: true,
    shelves: [
      shelfOf('fresh-milk', 8, 8), shelfOf('fresh-milk', 8, 8), shelfOf('fresh-milk', 8, 8), shelfOf('fresh-milk', 3, 8, { inShop: true }), shelfOf('fresh-milk', 0, 8, { inShop: true }),
      shelfOf('yogurt', 14, 20), shelfOf('yogurt', 20, 20), shelfOf('butter', 0, 25, { missing: true, inShop: true }), shelfOf('mozzarella', 6, 20), shelfOf('cream', 20, 20),
    ],
  },
  /** Lo stesso frigo appena montato: nessun prodotto, e niente che manchi. */
  empty: { ...FRIDGE, says: { code: 'nothing.missing' }, coming: false, shelves: Array.from({ length: 10 }, () => shelfOf(null, 0, 0)) },

  read(shop, { of }) {
    const piece = [...shop.pieces.values()].find(({ look }) => look.id === of)
    if (!piece) return null
    const { id, model, number, shelves } = piece.look, known = getFurniture(model), sale = shop.onSale(OWNER)
    // solo in sala: di un prodotto in magazzino non si dice che manca
    const missing = (product: CatalogId): boolean => known.customers !== 'none' && !sale.some((other) => other.product === product && other.units > 0)
    const ended = shelves.find(({ product }) => product !== null && missing(product))?.product
    const [carried] = shop.person(OWNER).goods
    return {
      page: 'furniture', at: shop.now, id, model, number,
      says: ended ? { code: 'product.missing', product: ended } : { code: 'nothing.missing' },
      coming: carried !== undefined && shelves.some(({ product }) => product === carried),
      shelves: shelves.map(({ product, units }) => (product === null ? shelfOf(null, 0, 0)
        : shelfOf(product, units, holdsOf(known, product), { missing: missing(product), inShop: shop.dock.some((crate) => crate?.product === product) }))),
      paid: known.price, resale: Math.round((known.price * RESALE) / 100), can: { move: null, sell: null },
    }
  },
}
