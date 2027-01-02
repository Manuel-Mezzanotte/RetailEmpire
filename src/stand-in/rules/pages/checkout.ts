// La scheda di una cassa pronta (SC-59).
import { DAY, PAPER_BAGS, hours, minutes } from '../../../catalog'
import { ACTION, type PersonLook } from '../../../shared/frame'
import type { PageRequest } from '../../../shared/pages'
import type { CheckoutPage } from '../../../shared/pages/checkout'
import type { ShelfCard } from '../../../shared/pages/furniture'
import { OWNER, same, type FakeShop } from '../shop'
import { furniture } from './furniture'
import type { FakePage } from './index'

const TILL = { page: 'checkout', at: 2 * DAY + hours(10), id: 14, model: 'checkout-compact', number: 1, paid: 60_000, resale: 18_000, coming: false, serves: null } as const
const HIDDEN = { code: 'impossible' } as const
/** La fila d'esempio: una lavoratrice, un anziano, una studentessa. */
const LINE: readonly PersonLook[] = ([[7, 'worker', true], [4, 'senior', false], [14, 'student', true]] as const).map(([look, profile, woman], at) => ({ id: 61 + at, kind: 'customer', look, wardrobe: 2, profile, woman, companions: 0 }))
/** Il ripiano delle buste: non si assegna, non si libera e non si riporta indietro (formati.md, 6). */
const bags = (units: number): ShelfCard =>
  ({ product: PAPER_BAGS, label: PAPER_BAGS, units, holds: 500, missing: units === 0, can: { restock: null, assign: HIDDEN, free: HIDDEN, takeBack: HIDDEN } })

/** Com'è adesso. Nel negozio finto lavora una cassa sola: le altre non hanno mai la fila, e lì non si può servire. */
function read(shop: FakeShop, request: PageRequest): CheckoutPage | null {
  const about = furniture.read(shop, request)
  if (!about) return null
  const { line, station, byHand, now, joined } = shop, isWorking = shop.byId(request.of)?.slot === shop.checkout, me = shop.person(OWNER), job = shop.asked ?? shop.job
  // se non gli si è chiesto altro alla cassa ci va da sé; da quando comanda chi gioca, solo se c'è la fila
  const serves = !isWorking || (job && job.kind !== 'serve') ? null : same(me.cell, station.stand) ? 'here' : job || line.length || !byHand ? 'going' : null
  const waiting = isWorking ? line.length : 0, people = isWorking ? line.map((id) => shop.person(id).look) : [], first = isWorking ? line[me.doing.action === ACTION.scan ? 1 : 0] : undefined, since = first === undefined ? undefined : joined.get(first)
  return {
    ...about, page: 'checkout', says: about.says.code === 'bags.missing' || serves || !waiting ? about.says : { code: 'checkout.unserved', waiting },
    serves, waiting, line: people.map(({ look }) => look), people, waited: since === undefined ? null : Math.max(1, Math.floor((now - since) / minutes(1))) * minutes(1), receipts: isWorking ? shop.receipts : 0,
    can: { ...about.can, serve: isWorking && !serves ? null : HIDDEN },
  }
}

export const checkout: FakePage<CheckoutPage> = {
  /** Tre in fila e nessuno che serve: finché c'è la fila non si sposta e non si vende (CO-68). */
  full: {
    ...TILL, says: { code: 'checkout.unserved', waiting: 3 }, shelves: [bags(340)], waiting: 3, line: LINE.map(({ look }) => look), people: LINE, waited: minutes(4), receipts: 38,
    can: { serve: null, move: { code: 'use.queue' }, sell: { code: 'use.queue' }, replace: { code: 'use.queue' } },
  },
  /** Appena montata, senza buste. */
  empty: { ...TILL, says: { code: 'bags.missing' }, shelves: [bags(0)], waiting: 0, line: [], people: [], waited: null, receipts: 0, can: { serve: null, move: null, sell: null, replace: null } },
  read,
}
