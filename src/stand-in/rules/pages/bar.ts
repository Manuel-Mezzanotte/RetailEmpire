// La barra in alto (SC-29).
import { DAY, MINUTE, hours, minutes } from '../../../catalog'
import type { Time } from '../../../shared/basics'
import type { BarPage } from '../../../shared/pages/bar'
import { isShort, stockIn } from '../reorder'
import { SHOP_START, XP } from '../shop'
import type { FakePage } from './index'
import { MILK_MISSING } from './notices'
import { ALL_BUILT } from './order'

/** Il negozio finto comincia al livello della barra disegnata in SC-28. */
const LEVEL = 12, XP_NEEDED = 2_000, POINTS = 4
/** L'esperienza di uno scontrino (SV-01), e i giorni di un anno (PA-51). */
const RECEIPT_XP = 2, YEAR_DAYS = 56

const page = 'bar'
const clockOf = (at: Time): Pick<BarPage, 'at' | 'minute' | 'day' | 'year'> => {
  const day = Math.floor(at / DAY) + 1
  return { at, minute: at - (at % MINUTE), day, year: Math.ceil(day / YEAR_DAYS) }
}

export const bar: FakePage<BarPage> = {
  /** La barra disegnata in SC-28: tre avvisi da leggere, e uno è appena nato. I prodotti da riordinare sono quelli di f2-prodotto. */
  full: {
    page, ...clockOf(33 * DAY + hours(11) + minutes(24)), paused: false, state: 'open', balance: 3_648_000, level: LEVEL, xp: XP, xpNeeded: XP_NEEDED, points: POINTS, avatar: 1, toReorder: 3,
    bell: { unread: 3, worst: 'warning', fresh: [MILK_MISSING] },
  },
  /** Il primo minuto di una partita (PA-28, SC-E1). */
  empty: { page, ...clockOf(hours(7)), paused: true, isNew: true, state: 'closed', balance: 150_000, level: 1, xp: 0, xpNeeded: 130, points: 0, avatar: 1, bell: { unread: 0, worst: null, fresh: [] } },

  read(shop) {
    const { now, paused, balance, xp: before, receipts, bell, state, game: { avatar } } = shop, stockOf = stockIn(shop), toReorder = ALL_BUILT.filter((product) => isShort(stockOf(product))).length
    const xp = before + receipts * RECEIPT_XP, levels = Math.floor(xp / XP_NEEDED), clock = clockOf(now)
    return { page, ...clock, paused, ...(now === SHOP_START ? { isNew: true } : {}), state, balance, level: LEVEL + levels, xp: xp % XP_NEEDED, xpNeeded: XP_NEEDED, points: POINTS + levels, avatar, ...(toReorder ? { toReorder } : {}), bell: bell.inBar(clock.minute) }
  },
}
