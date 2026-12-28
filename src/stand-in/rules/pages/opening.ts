// «Apertura» (SC-133).
import { DAY, PAPER_BAGS, hours, minutes } from '../../../catalog'
import type { OpeningPage, SkipChoice } from '../../../shared/pages/opening'
import type { Saying } from '../../../shared/pages/saying'
import type { Reason } from '../../../shared/reasons'
import { dayOf } from '../../../shared/slots'
import { ALL_DAY, WEEK, nextClosing, nextOpening } from '../hours'
import { cratesOf, isCheckout, type FakeShop } from '../shop'
import { inBack } from '../stores'
import type { FakePage } from './index'

const page = 'opening', NOT_NOW = { code: 'impossible' } as const

type Meanwhile = Pick<SkipChoice, 'crates' | 'parcels' | 'toBuild'>
const NOTHING: Meanwhile = { crates: 0, parcels: 0, toBuild: 0 }
/** Le quattro ore prima di un'apertura (PA-78). `meanwhile`: che cosa succede fino a quell'ora (PA-82). */
const skipsTo = (opens: number, now: number, meanwhile: (at: number) => Meanwhile): SkipChoice[] =>
  ([0, 30, 60, 180] as const).map((before) => {
    const at = opens - minutes(before), passed = at <= now
    return { before, at, days: dayOf(at) - dayOf(now), passed, ...(passed ? NOTHING : meanwhile(at)) }
  })
/** Ciò che è in viaggio e fino a quell'ora arriva; i pacchi restano da montare, perché durante il salto nessuno ne comincia uno (PA-81). */
function until({ deliveries, pieces }: FakeShop, at: number): Meanwhile {
  const all = [...pieces.values()].map(({ look }) => look), parcels = all.filter(({ state, arrives = Infinity }) => state === 'ghost' && arrives <= at).length
  const goods = deliveries.filter(({ arrives }) => arrives <= at).flatMap((delivery) => delivery.goods)
  return { crates: goods.reduce((sum, { product, units }) => sum + cratesOf(product, units), 0), parcels, toBuild: parcels + all.filter(({ state }) => state === 'parcel').length }
}

/** Fino a quando vale ciò che c'è adesso (PA-62, PA-63). Una chiusura alle 24:00 è del giorno che finisce. */
function saysOf({ now, week, state }: FakeShop): Saying {
  const closing = state === 'closing', at = state === 'open' ? nextClosing(week, now) : nextOpening(week, now)
  if (state === 'open') return at === null ? { code: 'shop.openAlways' } : { code: 'shop.openUntil', at, today: dayOf(at - 1) === dayOf(now) }
  return at === null ? { code: 'shop.closedAlways', closing } : { code: 'shop.closedUntil', closing, at, today: dayOf(at) === dayOf(now) }
}
/** Perché «Apri ora» non si può premere. */
export function whyNotOpen(shop: FakeShop): Reason | null {
  if (shop.isOpen) return NOT_NOW
  if ([...shop.pieces.values()].some(({ look }) => isCheckout(look.model) && look.state === 'ready')) return null
  const isComing = shop.deliveries.some(({ goods }) => goods.some(({ product }) => product === PAPER_BAGS))
  return { code: isComing || inBack(shop, PAPER_BAGS) > 0 ? 'open.noCheckout' : 'open.nothing' }
}
/** Perché non si può saltare (PA-85). */
export function whyNotSkip({ state, customers, week, now }: FakeShop): Reason | null {
  if (state === 'open') return { code: 'skip.open' }
  if (state === 'closing') return { code: 'skip.closing', customers }
  if (nextOpening(week, now) !== null) return null
  return { code: week.every(({ length }) => length === 0) ? 'skip.noOpening' : 'skip.always' }
}

export const opening: FakePage<OpeningPage> = {
  /** Quella disegnata in SC-133: è sabato sera, e si riapre lunedì. */
  full: {
    page, at: 33 * DAY + hours(20) + minutes(30), says: { code: 'shop.closedUntil', closing: false, at: 35 * DAY + hours(8), today: false },
    week: [ALL_DAY, ALL_DAY, [{ from: 480, to: 780 }, { from: 900, to: 1_200 }], ALL_DAY, ALL_DAY, ALL_DAY, []],
    can: { open: null, close: NOT_NOW, skip: null },
    skips: skipsTo(35 * DAY + hours(8), 33 * DAY + hours(20) + minutes(30), () => ({ crates: 2, parcels: 1, toBuild: 1 })), tasks: 3,
  },
  /** Il primo minuto di una partita: manca ancora tutto, e «1 ora prima» è già passata. */
  empty: {
    page, at: hours(7), says: { code: 'shop.notYetOpened' }, week: WEEK, can: { open: { code: 'open.nothing' }, close: NOT_NOW, skip: null },
    skips: skipsTo(hours(8), hours(7), () => NOTHING), tasks: 0,
  },

  read(shop) {
    const { now, week } = shop, opens = nextOpening(week, now), skip = whyNotSkip(shop)
    return {
      page, at: now, says: saysOf(shop), week, can: { open: whyNotOpen(shop), close: shop.isOpen ? null : NOT_NOW, skip },
      skips: skip || opens === null ? [] : skipsTo(opens, now, (at) => until(shop, at)),
      tasks: shop.work && shop.work.kind !== 'go' ? 1 : 0,                // qui il proprietario ha un lavoro per volta
    }
  },
}
