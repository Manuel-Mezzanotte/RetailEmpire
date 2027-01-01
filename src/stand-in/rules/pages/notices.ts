// La finestrella degli avvisi (SC-124).
import { DAY, hours, minutes } from '../../../catalog'
import { lot, type Time } from '../../../shared/basics'
import type { Notice, NoticeCode, NoticeData } from '../../../shared/notices'
import type { NoticesPage } from '../../../shared/pages/notices'
import type { FakePage } from './index'

/** L'inizio del giorno 34, quello della barra di SC-28: sono le 11:24. */
const TODAY: Time = 33 * DAY
const page = 'notices', at = TODAY + hours(11) + minutes(24)

/** Ancora aperto e da leggere, se non si dice altro. `data` ha i campi di quel codice. */
export const noticeOf = <Code extends NoticeCode>(
  code: Code, { data, ...rest }: Omit<Notice, 'code' | 'data' | 'until' | 'read'> & { readonly data: NoticeData[Code] } & Partial<Pick<Notice, 'until' | 'read'>>,
): Notice => ({ code, until: null, read: false, ...rest, data: { ...data } })

/** L'avviso d'esempio di formati.md, 7: è nato adesso, e la barra lo sta mostrando (SC-129). */
export const MILK_MISSING = noticeOf('product.missing', { id: 5_120, level: 'warning', about: 'fresh-milk', data: { then: 'restock' }, since: at, goTo: { furniture: 1_042 } })

export const notices: FakePage<NoticesPage> = {
  /** Prima i tre da sistemare, poi i due che bastava leggere (SC-126). */
  full: {
    page, at, notices: [
      MILK_MISSING,
      noticeOf('checkout.unserved', {
        id: 5_117, level: 'warning', about: 1_007, data: { furniture: { id: 1_007, model: 'checkout-compact', number: 1 }, waiting: 3 },
        since: TODAY + hours(11) + minutes(21), read: true, goTo: { furniture: 1_007 },
      }),
      noticeOf('stockroom.full', {
        id: 5_103, level: 'warning', about: null, data: { crates: 2 }, since: TODAY + hours(10) + minutes(40), read: true, goTo: { cell: lot(18, 9), page: { page: 'dock' } },
      }),
      noticeOf('delivery.arrived', {
        id: 5_102, level: 'info', about: null, data: { crates: 14, stockroom: 12, dock: 2 }, since: TODAY + hours(10) + minutes(40), goTo: { page: { page: 'stockroom' } },
      }),
      noticeOf('day.closed', { id: 5_071, level: 'info', about: null, data: { day: 33, profit: 2_840 }, since: TODAY, goTo: { page: { page: 'account', of: 33 } } }),
    ],
  },
  empty: { page, at, notices: [] },
  read: ({ now, bell }, { show }) => ({ page, at: now, notices: bell.list(show === 'week') }),
}
