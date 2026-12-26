// Gli avvisi (docs/tecnica/regole.md, 10). Quelli aperti si confrontano con ciò che non va adesso: nuovo, cambiato, finito. Tre raccontano
// invece una cosa successa: li apre chi la fa succedere (events.ts), e il confronto non li tocca.
import { NOTICE_DAYS, SAME_NOTICE, getFurniture } from '../../catalog'
import type { CatalogId, Id } from '../../shared/basics'
import type { NoticeData } from '../../shared/notices'
import { isStorage } from '../goods/storage'
import { isCheckout, isDisplay } from '../plan/kinds'
import { newId, type NoticeCode, type NoticeState, type State } from '../state'
import { dayOf } from '../time/clock'
import type { Fact } from './troubles'

const EVENTS: readonly NoticeCode[] = ['day.closed', 'delivery.arrived', 'furniture.ready']
export const isEvent = ({ code }: NoticeState): boolean => EVENTS.includes(code)
export const isOpen = ({ until }: NoticeState): boolean => until === null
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

/** Un problema, un avviso (SC-125): se cambia si aggiorna, se passa si chiude, se torna presto si riapre lo stesso. */
export function compare(state: State, troubles: readonly Fact[]): void {
  const { now, notices } = state, last = new Map(notices.map((notice) => [subjectOf(notice), notice])), still = new Set(troubles.map(subjectOf))
  for (const trouble of troubles) {
    const same = last.get(subjectOf(trouble))
    if (same && (same.until === null || now - same.until <= SAME_NOTICE)) {
      same.data = trouble.data
      same.until = null
    } else open(state, trouble)
  }
  for (const notice of notices) if (isOpen(notice) && (isEvent(notice) ? isOver(state, notice) : !still.has(subjectOf(notice)))) notice.until = now
}
/** Un arredo pronto non lo è più se non c'è più, o se aspettava un prodotto e adesso ne ha uno. */
function isOver({ furniture }: State, notice: NoticeState): boolean {
  if (notice.code !== 'furniture.ready') return false
  const piece = furniture.find(({ id }) => id === notice.about)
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
