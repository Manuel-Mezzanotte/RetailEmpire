// «Vendi» (SC-62). Lo stesso conto risponde al comando `furniture.sell`.
import { DAY, PAPER_BAGS, RESALE, getFurniture, hours } from '../../../catalog'
import type { CatalogId } from '../../../shared/basics'
import type { SalePage } from '../../../shared/pages/sale'
import type { Reason } from '../../../shared/reasons'
import { isCheckout, isRack, labelOf, named, type FakeShop, type Piece } from '../shop'
import { Stores, type Stowed } from '../stores'
import { resaleOf } from './furniture'
import type { FakePage } from './index'

const page = 'sale', at = 2 * DAY + hours(10)

/** Ciò che nel lotto c'era già si sposta e si toglie dalla fase 2; una cassa, quando la fila è finita. Tutto il resto anche mentre lo si usa (CO-68). */
export function whyNotMove(shop: FakeShop, { slot }: Piece): Reason | null {
  if (shop.isYard(slot)) return { code: 'impossible' }
  return slot === shop.checkout && shop.line.length > 0 ? { code: 'use.queue' } : null
}

/** Dove va la merce di un arredo che se ne va (CO-71). `stores`: come sarebbero poi magazzino e scarico. */
export function emptied(shop: FakeShop, { slot, look }: Piece): { readonly stores: Stores; readonly goods: readonly (Stowed & { readonly product: CatalogId })[] } {
  const stores = Stores.of(shop, slot), held = new Map<CatalogId, number>()
  for (const { product, units } of look.shelves) if (product && units) held.set(product, (held.get(product) ?? 0) + units)
  return { stores, goods: [...held].map(([product, units]) => ({ product, ...stores.put(product, units) })) }
}

export function saleOf(shop: FakeShop, piece: Piece): SalePage {
  const { look } = piece, isReady = look.state === 'ready', { stores, goods } = emptied(shop, piece), left = goods.reduce((sum, one) => sum + one.left, 0), needed = stores.neededAt(shop)
  const others = [...shop.pieces.values()].filter((other) => other !== piece && other.look.state === 'ready')
  const same = isCheckout(look.model) ? isCheckout : isRack(look.model) ? isRack : (model: CatalogId): boolean => !isCheckout(model) && !isRack(model) && getFurniture(model).keeps !== null
  // di ogni prodotto conta il cartellino, e dove il cartellino non c'è ciò che è rimasto sopra
  const labels = new Set(look.shelves.map((shelf) => labelOf(shelf) ?? shelf.product)), kept = new Set(others.filter((other) => same(other.look.model)).flatMap((other) => other.look.shelves.map(labelOf)))
  const last = !isReady || !look.shelves.length || isRack(look.model) || others.some((other) => same(other.look.model)) ? null : isCheckout(look.model) ? 'checkout' : 'shelf'
  const sell: Reason | null = whyNotMove(shop, piece) ?? (look.state === 'ghost' ? { code: 'sell.onTheWay' } : last === 'checkout' ? { code: 'sell.lastCheckout' }
    : left ? { code: 'sell.noRoom', units: left } : needed === null ? null : { code: 'sell.neededAt', at: needed })
  return {
    page, at: shop.now, ...named(piece), value: resaleOf(getFurniture(look.model).price), percent: RESALE / 10, last, can: { sell },
    goods: goods.filter((one) => one.stockroom + one.dock > 0).map(({ product, stockroom, dock }) => ({ product, stockroom, dock })),
    withoutShelf: [...labels].filter((label) => label !== null).filter((label) => label !== PAPER_BAGS && !kept.has(label)),
  }
}

export const sale: FakePage<SalePage> = {
  /** Il frigo di SC-60, l'unico arredo che espone: una parte entra nella scaffalatura refrigerata, il resto occupa tre posti dello scarico. */
  full: {
    page, at, id: 9, model: 'fridge-double-door', number: 1, value: 37_500, percent: 30,
    goods: [
      { product: 'fresh-milk', stockroom: 27, dock: 0 }, { product: 'yogurt', stockroom: 34, dock: 0 },
      { product: 'mozzarella', stockroom: 0, dock: 6 }, { product: 'cream', stockroom: 0, dock: 20 },
    ],
    withoutShelf: ['fresh-milk', 'yogurt', 'butter', 'mozzarella', 'cream'], last: 'shelf', can: { sell: null },
  },
  /** «Ti tornano 45 €»: uno scaffale vuoto, e in sala ce ne sono altri. */
  empty: { page, at, id: 71, model: 'wall-shelf-small', number: 2, value: 4_500, percent: 30, goods: [], withoutShelf: [], last: null, can: { sell: null } },

  read(shop, { of }) {
    const piece = shop.byId(of)
    return piece ? saleOf(shop, piece) : null
  },
}
