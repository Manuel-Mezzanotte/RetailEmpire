// Il riepilogo di un salto (SC-137).
import { DAY, hours, minutes } from '../../../catalog'
import type { SkippedPage } from '../../../shared/pages/skipped'
import type { FakePage } from './index'
import { noticeOf } from './notices'

const page = 'skipped', EVENING = 33 * DAY + hours(20)
const FRIDGE = { id: 1_093, model: 'fridge-single-door', number: 2 } as const, SHELF = { id: 1_090, model: 'wall-shelf-small', number: 3 } as const

export const skipped: FakePage<SkippedPage> = {
  /** Il salto di `opening`: dal sabato sera al lunedì alle 08:00. Il frigo è arrivato, ma nessuno aveva l'incarico di montarlo. */
  full: {
    page, at: 35 * DAY + hours(8), from: EVENING + minutes(30), to: 35 * DAY + hours(8),
    goods: [{ product: 'rice', units: 10, crates: 1 }, { product: 'fresh-milk', units: 24, crates: 1 }], parcels: [FRIDGE], built: [SHELF],
    notices: [
      noticeOf('day.closed', { id: 5_214, level: 'info', about: null, data: { day: 35, profit: 0 }, since: 35 * DAY, goTo: { page: { page: 'account', of: 35 } } }),
      noticeOf('day.closed', { id: 5_211, level: 'info', about: null, data: { day: 34, profit: 5_180 }, since: 34 * DAY, goTo: { page: { page: 'account', of: 34 } } }),
      noticeOf('delivery.arrived', { id: 5_208, level: 'info', about: null, data: { crates: 2, stockroom: 2, dock: 0 }, since: EVENING + minutes(110), goTo: { page: { page: 'stockroom' } } }),
      noticeOf('parcel.arrived', { id: 5_207, level: 'info', about: FRIDGE.id, data: { furniture: FRIDGE }, since: EVENING + minutes(95), goTo: { furniture: FRIDGE.id } }),
      noticeOf('furniture.ready', { id: 5_206, level: 'info', about: SHELF.id, data: { furniture: SHELF, then: 'product' }, since: EVENING + minutes(41), goTo: { furniture: SHELF.id } }),
    ],
  },
  /** Una notte in cui non è successo niente. */
  empty: { page, at: hours(8), from: hours(7), to: hours(8), goods: [], parcels: [], built: [], notices: [] },
  read: ({ now, skipped: last }) => last && { page, at: now, ...last },
}
