// La scheda di un arredo pronto: uno che espone (SC-60), o uno da deposito con i suoi moduli (SC-59).
import { DAY, RESALE, WHOLE, getFurniture, hours } from '../../../catalog'
import type { CatalogId, Cents } from '../../../shared/basics'
import type { FurniturePage, ShelfCard } from '../../../shared/pages/furniture'
import { OWNER, holdsOf, isCheckout, isRack, labelOf, type FakeShop, type Piece } from '../shop'
import { isBringing, whyNotRestock, whyNotTakeBack } from '../work'
import type { FakePage } from './index'
import { saleOf, whyNotMove } from './sale'

const page = 'furniture'
const at = 2 * DAY + hours(10)
const CAN = { move: null, sell: null, replace: null } as const
/** Un pulsante che per quella cosa non esiste: il tablet non lo fa vedere (SC-54). */
const HIDDEN = { code: 'impossible' } as const
/** Quanto torna vendendo un arredo (CO-70). */
export const resaleOf = (paid: Cents): Cents => Math.round((paid * RESALE) / WHOLE)

interface About { readonly missing?: boolean; readonly inShop?: boolean; readonly label?: CatalogId | null }
/** `inShop`: se in negozio c'è della merce da metterci; `label`: solo se il cartellino non è del prodotto che c'è. I motivi sono quelli di ME-102. */
function shelfOf(product: CatalogId | null, units: number, holds: number, { missing = false, inShop = false, label = product }: About = {}): ShelfCard {
  return {
    product, label, units, holds, missing,
    can: {
      restock: label === null ? HIDDEN : label === product && units >= holds ? { code: 'restock.full' } : inShop ? null : { code: 'restock.nothing', product: label },
      assign: null, free: label === null ? HIDDEN : null, takeBack: units ? null : { code: 'takeBack.nothing' },
    },
  }
}
/** Un modulo: si riempie da solo quando arriva la merce, quindi «Rifornisci» e «Riporta in magazzino» non ci sono. */
export const moduleOf = (product: CatalogId | null, units: number, holds: number, label = product): ShelfCard =>
  ({ product, label, units, holds, missing: false, can: { restock: HIDDEN, assign: null, free: label === null ? HIDDEN : null, takeBack: HIDDEN } })

/** I moduli di un arredo da deposito, come sono adesso. */
export const modulesOf = ({ look: { model, shelves } }: Piece): ShelfCard[] =>
  shelves.map((shelf) => moduleOf(shelf.product, shelf.units, shelf.product ? holdsOf(getFurniture(model), shelf.product) : 0, labelOf(shelf)))
/** I ripiani di un arredo della sala. Quello di una cassa è delle sue buste: non si assegna, non si libera e non si riporta indietro (formati.md, 6). */
function shelvesOf(shop: FakeShop, piece: Piece): ShelfCard[] {
  const { model } = piece.look, missing = shop.missingIn(piece), places = shop.shelves(OWNER).filter(({ slot }) => slot === piece.slot)
  return places.map((one, i) => {
    const { product, units, label } = one, isFixed = isCheckout(model)
    return {
      product, label, units, holds: product ? holdsOf(getFurniture(model), product) : 0, missing: missing[i],
      can: { restock: whyNotRestock(shop, [one]), assign: isFixed ? HIDDEN : null, free: isFixed || label === null ? HIDDEN : null, takeBack: isFixed ? HIDDEN : whyNotTakeBack(shop, [one]) },
    }
  })
}

const FRIDGE = { page, at, id: 9, model: 'fridge-double-door', number: 1, paid: 125_000, resale: 37_500, can: CAN } as const
const RACK = { page, at, id: 22, model: 'storage-rack-small', number: 1, paid: 26_000, resale: 7_800, can: CAN, coming: false } as const

function read(shop: FakeShop, { of }: { readonly of?: unknown }): FurniturePage | null {
  const piece = shop.byId(of)
  if (!piece) return null
  const { id, model, number } = piece.look, { price } = getFurniture(model), { sell } = saleOf(shop, piece).can
  const about = { page, at: shop.now, id, model, number, paid: price, resale: resaleOf(price), can: { move: whyNotMove(shop, piece), sell, replace: sell } } as const
  if (isRack(model)) {
    const all = modulesOf(piece)
    return { ...about, coming: false, shelves: all, says: { code: all.some(({ product, units, holds }) => product === null || units < holds) ? 'modules.room' : 'modules.full' } }
  }
  const all = shelvesOf(shop, piece), first = all.find(({ missing }) => missing)?.label, labels = new Set(all.flatMap(({ label }) => label ?? []))
  return {
    ...about, shelves: all, coming: [...labels].some((label) => isBringing(shop, label, piece.slot)),
    says: first ? (isCheckout(model) ? { code: 'bags.missing' } : { code: 'product.missing', product: first }) : { code: all.length > 0 && !labels.size ? 'shelves.free' : 'nothing.missing' },
  }
}

export const furniture: FakePage<FurniturePage> = {
  /** Il frigo disegnato in SC-60, pezzo per pezzo. */
  full: {
    ...FRIDGE, says: { code: 'product.missing', product: 'butter' }, coming: true,
    shelves: [
      shelfOf('fresh-milk', 8, 8), shelfOf('fresh-milk', 8, 8), shelfOf('fresh-milk', 8, 8), shelfOf('fresh-milk', 3, 8, { inShop: true }), shelfOf('fresh-milk', 0, 8, { inShop: true }),
      shelfOf('yogurt', 14, 20), shelfOf('yogurt', 20, 20), shelfOf('butter', 0, 25, { missing: true, inShop: true }), shelfOf('mozzarella', 6, 20), shelfOf('cream', 20, 20),
    ],
  },
  /** Lo stesso frigo appena montato: nessun prodotto. */
  empty: { ...FRIDGE, says: { code: 'shelves.free' }, coming: false, shelves: Array.from({ length: 10 }, () => shelfOf(null, 0, 0)) },
  read,
}

export const modules: FakePage<FurniturePage> = {
  /** Un modulo assegnato e pieno; l'altro è libero, ma dentro ha già del riso (ME-39). */
  full: { ...RACK, says: { code: 'modules.room' }, shelves: [moduleOf('spaghetti', 100, 100), moduleOf('rice', 40, 100, null)] },
  empty: { ...RACK, says: { code: 'modules.room' }, shelves: [moduleOf(null, 0, 0), moduleOf(null, 0, 0)] },
  read,
}
