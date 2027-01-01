// I dati con cui si provano gli avvisi: gli stessi degli esempi di SC-131. Un codice nuovo senza il suo esempio non passa il controllo dei tipi.
import type { Named } from '@/shared/basics'
import type { NoOrder, Notice, NoticeCode, NoticeData, Remedy, Stops } from '@/shared/notices'

type Example<C extends NoticeCode> = { readonly about: Notice['about']; readonly data: NoticeData[C] }
type Examples = { readonly [C in NoticeCode]: readonly Example<C>[] }

const named = (model: string, number: number): Named => ({ id: 1_000 + number, model, number })
const shelf = named('wall-shelf-small', 2), rack = named('storage-rack-small', 1), second = named('checkout-compact', 2)
const of = <D>(about: Notice['about'], data: D) => ({ about, data })
const first = named('checkout-compact', 1)
/** Tutti i modi di rimediare, per un prodotto e per le buste. */
const remedies: readonly Remedy[] = [{ then: 'coming' }, { then: 'coming', who: 'Luca' }, { then: 'restock' }, { then: 'aboard' }, { then: 'arrives', at: 10 * 60_000 + 40_000 }, { then: 'order' }]
/** Per le buste, anche quando un ordine sarebbe rifiutato. */
const noOrders: readonly NoOrder[] = [{ then: 'makeRoom' }, { then: 'tooPoor', missing: 300 }]
const bagsLeft: readonly (Stops & { readonly units: number })[] = [{ units: 40 }, { units: 0 }, { units: 0, stops: 'customers', waiting: 3 }, { units: 0, stops: 'opening' }]

/** Con questi dati le due righe italiane sono, parola per parola, quelle del capitolo 8. */
export const notices: Examples = {
  'save.failing': [of(null, {})],
  'checkout.unserved': [of(first.id, { furniture: first, waiting: 3 })],
  'checkout.bags': [
    ...bagsLeft.flatMap((left) => remedies.map((remedy) => of(first.id, { furniture: first, ...left, ...remedy }))),
    ...bagsLeft.flatMap((left) => noOrders.map((why) => of(first.id, { furniture: first, ...left, ...why }))),
    of(first.id, { furniture: first, units: 0, then: 'serve' as const, other: second }),
  ],
  'shop.nothingToSell': [of(null, {})],
  'product.missing': remedies.map((remedy) => of('fresh-milk', remedy)),
  'stockroom.full': [of(null, { crates: 3 })],
  'truck.holding': [of(null, { crates: 2 })],
  'parcel.arrived': [of(shelf.id, { furniture: shelf })],
  'furniture.ready': [
    of(shelf.id, { furniture: shelf, then: 'product' as const }),
    of(second.id, { furniture: second, then: 'serve' as const }),
    of(rack.id, { furniture: rack, then: 'store' as const }),
    of(1_001, { furniture: named('green-wall', 1) }),
  ],
  'delivery.arrived': [of(null, { crates: 14, stockroom: 12, dock: 2 }), of(null, { crates: 14, stockroom: 0, dock: 0 })],
  'customers.foundNothing': [of(null, { customers: 5, product: 'olive-oil' })],
  'day.closed': [of(34, { day: 34, money: 4_320 })],
  'game.slow': [of(null, {})],
  'game.updated': [of(null, {})],
}

/** Altri casi, che i capitoli non scrivono: uno solo invece di tanti, tutto da una parte, un conto sotto zero. */
export const moreNotices: Partial<Examples> = {
  'checkout.unserved': [of(first.id, { furniture: first, waiting: 1 })],
  'checkout.bags': [of(first.id, { furniture: first, units: 1, then: 'order' }), of(first.id, { furniture: first, units: 0, stops: 'customers', waiting: 1, then: 'restock' })],
  'stockroom.full': [of(null, { crates: 1 })],
  'truck.holding': [of(null, { crates: 1 })],
  'delivery.arrived': [
    of(null, { crates: 1, stockroom: 1, dock: 0 }), of(null, { crates: 1, stockroom: 0, dock: 1 }), of(null, { crates: 9, stockroom: 9, dock: 0 }),
    of(null, { crates: 6, stockroom: 0, dock: 6 }), of(null, { crates: 7, stockroom: 1, dock: 6 }), of(null, { crates: 9, stockroom: 3, dock: 4 }),
    of(null, { crates: 1, stockroom: 0, dock: 0 }), of(null, { crates: 8, stockroom: 0, dock: 6 }), of(null, { crates: 5, stockroom: 1, dock: 0 }),
  ],
  'customers.foundNothing': [of(null, { customers: 1, product: 'fresh-milk' })],
  'day.closed': [of(7, { day: 7, money: -1_200 })],
}

export type Spoken = Pick<Notice, 'code' | 'about' | 'data'>
export const spoken = (examples: Partial<Examples>): readonly Spoken[] =>
  Object.entries(examples).flatMap(([code, list]) => list.map((example) => ({ code, ...example }) as Spoken))
