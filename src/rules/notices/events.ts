// I tre avvisi che raccontano una cosa successa (docs/tecnica/regole.md, 10): li apre chi la fa succedere.
import type { Time } from '../../shared/basics'
import type { NoticeData } from '../../shared/notices'
import { moneyOf } from '../money/days'
import { named } from '../plan/names'
import type { DayAccount, FurnitureState, NoticeState, State } from '../state'
import { dayOf } from '../time/clock'
import { open } from './notices'

/** Il conto di un giorno è pronto, con i soldi di quel giorno (SO-34). */
export const dayClosed = (state: State, account: DayAccount): void => open(state, { code: 'day.closed', about: null, data: { day: account.day, profit: moneyOf(account) } })

/** Un arredo è montato (CO-63). */
export const furnitureReady = (state: State, piece: FurnitureState): void => open(state, { code: 'furniture.ready', about: piece.id, data: { furniture: named(piece) } })

type Arrived = NoticeData['delivery.arrived']
/** Quanti colli sono scesi dal camion, e dove sono finiti. */
export type Unloaded = Omit<Arrived, 'crates'>
/** Le consegne di un giorno stanno in un avviso solo: ogni volta torna da leggere, con l'ora di adesso (SC-131). */
export function goodsArrived(state: State, arrived: Arrived): void {
  const today = arrivedOn(state, state.now)
  if (!today) return open(state, { code: 'delivery.arrived', about: null, data: arrived })
  today.data = plus(today.data, arrived)
  today.since = state.now
  today.until = null
  today.read = false
}
/** Ciò che scende più tardi dal camion era già arrivato: si aggiunge al suo giorno, e non c'è niente di nuovo da leggere. */
export function goodsUnloaded(state: State, arrives: Time, down: Unloaded): void {
  const that = arrivedOn(state, arrives)
  if (that) that.data = plus(that.data, { crates: 0, ...down })
}
const arrivedOn = ({ notices }: State, at: Time): Extract<NoticeState, { readonly code: 'delivery.arrived' }> | undefined =>
  notices.find((notice) => notice.code === 'delivery.arrived' && dayOf(notice.since) === dayOf(at)) as Extract<NoticeState, { readonly code: 'delivery.arrived' }> | undefined
const plus = (a: Arrived, b: Arrived): Arrived => ({ crates: a.crates + b.crates, stockroom: a.stockroom + b.stockroom, dock: a.dock + b.dock })
