// Gli avvisi (docs/tecnica/regole.md, 10). Quelli aperti si confrontano con ciò che non va adesso: nuovo, cambiato, finito. Quattro raccontano
// invece una cosa successa: li apre chi la fa succedere (events.ts), e il confronto non li tocca.
import { NOTICE_DAYS, SAME_NOTICE, getFurniture } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import type { NoticeData, NoticeLevel } from '../../shared/notices'
import { isStorage } from '../goods/storage'
import { cratesAboard } from '../goods/truck'
import { isCheckout, isDisplay } from '../plan/kinds'
import { newId, type NoticeCode, type NoticeState, type State } from '../state'
import { dayOf } from '../time/clock'
import type { Fact } from './troubles'

const EVENTS: readonly NoticeCode[] = ['day.closed', 'delivery.arrived', 'furniture.ready', 'customers.foundNothing']
export const isEvent = ({ code }: NoticeState): boolean => EVENTS.includes(code)
export const isOpen = ({ until }: NoticeState): boolean => until === null
const LEVEL: { readonly [Code in NoticeCode]: NoticeLevel } = {
  'checkout.unserved': 'warning', 'checkout.bags': 'warning', 'shop.nothingToSell': 'warning', 'product.missing': 'warning', 'stockroom.full': 'warning', 'truck.holding': 'warning',
  'parcel.arrived': 'info', 'furniture.ready': 'info', 'delivery.arrived': 'info', 'day.closed': 'info', 'customers.foundNothing': 'info',
}
/** Quanto è grave (SC-131). Una cassa senza buste è urgente se per questo qualcosa è fermo. */
export const levelOf = ({ code, data }: Pick<NoticeState, 'code' | 'data'>): NoticeLevel => ('stops' in data ? 'urgent' : LEVEL[code])
/** Che cosa si fa con un arredo appena montato (SC-131); niente, se basta averlo. */
export function nextStep(model: CatalogId): NoticeData['furniture.ready']['then'] {
  if (isCheckout(model)) return 'serve'
  if (isStorage(getFurniture(model))) return 'store'
  return isDisplay(model) ? 'product' : undefined
}
/** Se non c'è niente da sistemare: letto vuol dire anche finito (SC-126). A un ripiano pronto serve ancora un prodotto. */
const isJustNews = (notice: NoticeState): boolean => isEvent(notice) && !(notice.code === 'furniture.ready' && nextStep(notice.data.furniture.model) === 'product')
/** Codice e cosa: un avviso solo (SC-125). */
export const subjectOf = ({ code, about }: Pick<NoticeState, 'code' | 'about'>): string => `${code} ${about}`

export function open(state: State, fact: Fact): void {
  state.notices.push({ id: newId(state), ...fact, since: state.now, until: null, read: false } as NoticeState)
}

/** Un problema, un avviso (SC-125): se cambia si aggiorna, se passa si chiude, se torna presto si riapre lo stesso. Se cambia livello torna da leggere (SC-126). */
export function compare(state: State, troubles: readonly Fact[]): void {
  const { now, notices } = state, last = new Map(notices.map((notice) => [subjectOf(notice), notice])), still = new Set(troubles.map(subjectOf))
  for (const trouble of troubles) {
    const same = last.get(subjectOf(trouble))
    if (same && (same.until === null || now - same.until <= SAME_NOTICE)) {
      if (levelOf(trouble) !== levelOf(same)) {
        same.since = now
        same.read = false
      }
      same.data = trouble.data
      same.until = null
    } else open(state, trouble)
  }
  for (const notice of notices) if (isOpen(notice) && (isEvent(notice) ? isOver(state, notice) : !still.has(subjectOf(notice)))) notice.until = now
}
/** I colli arrivati non sono più una notizia quando allo scarico, e sul camion, non ne resta uno. Un arredo pronto non lo è più se non c'è più, o se aspettava un prodotto e adesso ne ha uno. */
function isOver(state: State, notice: NoticeState): boolean {
  // se erano andati tutti in magazzino allo scarico non ce ne sono mai stati: allora basta leggerlo
  if (notice.code === 'delivery.arrived') return notice.data.dock > 0 && state.dock.every((spot) => spot === null) && cratesAboard(state) === 0
  if (notice.code !== 'furniture.ready') return false
  const piece = state.furniture.find(({ id }) => id === notice.about)
  return !piece || (!isJustNews(notice) && piece.shelves.some(({ label }) => label !== null))
}

/** Quelli che non ci sono più si saltano: a mezzanotte uno può sparire mentre la finestrella è ancora aperta. */
export function read({ now, notices }: State, ids: readonly Id[]): void {
  for (const notice of notices) if (ids.includes(notice.id)) {
    notice.read = true
    if (isOpen(notice) && isJustNews(notice)) notice.until = now
  }
}

/** A mezzanotte: di quelli finiti restano i sette giorni prima di oggi, più oggi. Quelli che nessuno ha letto invecchiano allo stesso modo (SC-130). */
export function forgetOld(state: State): void {
  const first = dayOf(state.now) - NOTICE_DAYS
  state.notices = state.notices.filter((notice) => (isOpen(notice) && !isEvent(notice)) || dayOf(notice.until ?? notice.since) >= first)
}
