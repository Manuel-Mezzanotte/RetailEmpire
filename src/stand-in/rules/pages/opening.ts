// «Apertura» (SC-133).
import { DAY, hours, minutes } from '../../../catalog'
import type { Opening } from '../../../shared/commands'
import type { OpeningPage, SkipChoice } from '../../../shared/pages/opening'
import type { Examples } from './index'

const page = 'opening', NOT_NOW = { code: 'impossible' } as const
/** Dalle 08:00 alle 20:00, come propone una partita nuova (PA-59). */
const ALL_DAY: readonly Opening[] = [{ from: 480, to: 1_200 }]
const WEEK: readonly (readonly Opening[])[] = [ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY]

/** Le quattro ore prima di un'apertura (PA-78). `meanwhile`: che cosa succede fino ad allora. */
const skipsTo = (opens: number, now: number, meanwhile: Pick<SkipChoice, 'crates' | 'parcels' | 'toBuild'>): SkipChoice[] =>
  ([0, 30, 60, 180] as const).map((before) => {
    const at = opens - minutes(before), passed = at <= now
    return { before, at, passed, ...(passed ? { crates: 0, parcels: 0, toBuild: 0 } : meanwhile) }
  })

export const opening: Examples<OpeningPage> = {
  /** Quella disegnata in SC-133: è sabato sera, e si riapre lunedì. */
  full: {
    page, at: 33 * DAY + hours(20) + minutes(30), says: { code: 'shop.closedUntil', closing: false, at: 35 * DAY + hours(8), today: false },
    week: [ALL_DAY, ALL_DAY, [{ from: 480, to: 780 }, { from: 900, to: 1_200 }], ALL_DAY, ALL_DAY, ALL_DAY, []],
    can: { open: null, close: NOT_NOW, skip: null },
    skips: skipsTo(35 * DAY + hours(8), 33 * DAY + hours(20) + minutes(30), { crates: 2, parcels: 1, toBuild: 1 }),
  },
  /** Il primo minuto di una partita: manca ancora tutto, e «1 ora prima» è già passata. */
  empty: {
    page, at: hours(7), says: { code: 'shop.notYetOpened' }, week: WEEK, can: { open: { code: 'open.noCheckout' }, close: NOT_NOW, skip: null },
    skips: skipsTo(hours(8), hours(7), { crates: 0, parcels: 0, toBuild: 0 }),
  },
}
