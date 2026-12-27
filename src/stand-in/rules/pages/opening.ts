// «Apertura» (SC-133).
import { DAY, PAPER_BAGS, hours, minutes } from '../../../catalog'
import type { OpeningPage, SkipChoice } from '../../../shared/pages/opening'
import type { Saying } from '../../../shared/pages/saying'
import type { Reason } from '../../../shared/reasons'
import { dayOf } from '../../../shared/slots'
import { ALL_DAY, WEEK, nextClosing, nextOpening } from '../hours'
import { isCheckout, type FakeShop } from '../shop'
import { inBack } from '../stores'
import type { FakePage } from './index'

const page = 'opening', NOT_NOW = { code: 'impossible' } as const

/** Le quattro ore prima di un'apertura (PA-78). `meanwhile`: che cosa succede fino ad allora. */
const skipsTo = (opens: number, now: number, meanwhile: Pick<SkipChoice, 'crates' | 'parcels' | 'toBuild'>): SkipChoice[] =>
  ([0, 30, 60, 180] as const).map((before) => {
    const at = opens - minutes(before), passed = at <= now
    return { before, at, passed, ...(passed ? { crates: 0, parcels: 0, toBuild: 0 } : meanwhile) }
  })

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
function whyNotSkip(shop: FakeShop, opens: number | null): Reason | null {
  const { state, customers } = shop
  if (state === 'open') return { code: 'skip.open' }
  if (state === 'closing') return { code: 'skip.closing', customers }
  return opens === null ? { code: 'skip.noOpening' } : null
}

export const opening: FakePage<OpeningPage> = {
  /** Quella disegnata in SC-133: è sabato sera, e si riapre lunedì. */
  full: {
    page, at: 33 * DAY + hours(20) + minutes(30), says: { code: 'shop.closedUntil', closing: false, at: 35 * DAY + hours(8), today: false },
    week: [ALL_DAY, ALL_DAY, [{ from: 480, to: 780 }, { from: 900, to: 1_200 }], ALL_DAY, ALL_DAY, ALL_DAY, []],
    can: { open: null, close: NOT_NOW, skip: null },
    skips: skipsTo(35 * DAY + hours(8), 33 * DAY + hours(20) + minutes(30), { crates: 2, parcels: 1, toBuild: 1 }),
  },
  /** Il primo minuto di una partita: manca ancora tutto, e «1 ora prima» è già passata. */
  empty: {
    page, at: hours(7), says: { code: 'shop.notYetOpened' }, week: WEEK, can: { open: { code: 'open.nothing' }, close: NOT_NOW, skip: null },
    skips: skipsTo(hours(8), hours(7), { crates: 0, parcels: 0, toBuild: 0 }),
  },

  read(shop) {
    const { now, week } = shop, opens = nextOpening(week, now), skip = whyNotSkip(shop, opens)
    return {
      page, at: now, says: saysOf(shop), week, can: { open: whyNotOpen(shop), close: shop.isOpen ? null : NOT_NOW, skip },
      skips: skip || opens === null ? [] : skipsTo(opens, now, { crates: 0, parcels: 0, toBuild: 0 }),
    }
  },
}
