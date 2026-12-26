// La scheda di un arredo pronto: uno che espone (SC-60), o uno da deposito con i suoi moduli (SC-59).
import { DAY, getFurniture, hours } from '../../../catalog'
import type { CatalogId, Cents } from '../../../shared/basics'
import type { FurniturePage, ShelfCard } from '../../../shared/pages/furniture'
import { OWNER, holdsOf, type FakeShop } from '../shop'
import type { FakePage } from './index'

const page = 'furniture'
const at = 2 * DAY + hours(10)
const CAN = { move: null, sell: null } as const
/** Un pulsante che per quella cosa non esiste: il tablet non lo fa vedere (SC-54). */
const HIDDEN = { code: 'impossible' } as const
/** Vendendo un arredo torna il 30% (CO-70). */
export const resaleOf = (paid: Cents): Cents => Math.round((paid * 30) / 100)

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
/** Il ripiano di una cassa: è già delle sue buste, e non si assegna, non si libera e non si riporta indietro (formati.md, 6). */
const bagsOf = (card: ShelfCard): ShelfCard => ({ ...card, can: { ...card.can, assign: HIDDEN, free: HIDDEN, takeBack: HIDDEN } })
/** Un modulo: si riempie da solo quando arriva la merce, quindi «Rifornisci» e «Riporta in magazzino» non ci sono. */
export const moduleOf = (product: CatalogId | null, units: number, holds: number, label = product): ShelfCard =>
  ({ product, label, units, holds, missing: false, can: { restock: HIDDEN, assign: null, free: label === null ? HIDDEN : null, takeBack: HIDDEN } })

/** Se allo scarico o in un modulo del magazzino ce n'è almeno un pezzo. */
const isStored = (shop: FakeShop, product: CatalogId | null): boolean => shop.dock.some((crate) => crate?.product === product)
  || [...shop.pieces.values()].some(({ look }) => getFurniture(look.model).category === 'stockroom' && look.shelves.some((shelf) => shelf.product === product && shelf.units > 0))

const FRIDGE = { page, at, id: 9, model: 'fridge-double-door', number: 1, paid: 125_000, resale: 37_500, can: CAN } as const
const RACK = { page, at, id: 22, model: 'storage-rack-small', number: 1, paid: 26_000, resale: 7_800, can: CAN, coming: false } as const

function read(shop: FakeShop, { of }: { readonly of?: unknown }): FurniturePage | null {
  const look = shop.byId(of)
  if (!look) return null
  const { id, model, number, shelves } = look, known = getFurniture(model), about = { page, at: shop.now, id, model, number, paid: known.price, resale: resaleOf(known.price), can: CAN } as const
  if (known.category === 'stockroom') {
    const modules = shelves.map(({ product, units, label = product }) => moduleOf(product, units, product ? holdsOf(known, product) : 0, label))
    return { ...about, coming: false, shelves: modules, says: { code: modules.some(({ product, units, holds }) => product === null || units < holds) ? 'modules.room' : 'modules.full' } }
  }
  const ended = shop.ended(), [carried] = shop.person(OWNER).goods
  const all = shelves.map(({ product, units, label = product }) => shelfOf(product, units, product ? holdsOf(known, product) : 0, {
    label, missing: label !== null && ended.includes(label), inShop: isStored(shop, label),
  }))
  const cards = known.category === 'checkouts' ? all.map(bagsOf) : all
  const first = cards.find(({ missing }) => missing)?.label
  return {
    ...about, shelves: cards, coming: carried !== undefined && cards.some(({ label }) => label === carried),
    says: first ? { code: 'product.missing', product: first } : cards.length > 0 && cards.every(({ label }) => label === null) ? { code: 'shelves.free' } : { code: 'nothing.missing' },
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
