// I quattro avvisi che raccontano una cosa successa (docs/tecnica/regole.md, 10): li apre chi la fa succedere.
import type { Time } from '../../shared/basics'
import type { NoticeData } from '../../shared/notices'
import { moneyOf } from '../money/days'
import { named } from '../plan/names'
import type { DayAccount, FurnitureState, NoticeState, State } from '../state'
import { dayOf } from '../time/clock'
import { open } from './notices'

/** Il conto di un giorno è pronto, con i soldi di quel giorno (SO-34). */
export const dayClosed = (state: State, account: DayAccount): void => open(state, { code: 'day.closed', about: null, data: { day: account.day, money: moneyOf(account) } })

/** Un arredo è montato (CO-63). */
export const furnitureReady = (state: State, piece: FurnitureState): void => open(state, { code: 'furniture.ready', about: piece.id, data: { furniture: named(piece) } })

/** Chi è uscito senza trovare niente di ciò che cercava (CL-145): uno al giorno, con quanti sono. 💡 Il numero cresce da solo, e non torna da leggere: la notizia è la stessa. */
export function foundNothing(state: State, data: NoticeData['customers.foundNothing']): void {
  const today = state.notices.find((notice) => notice.code === 'customers.foundNothing' && dayOf(notice.since) === dayOf(state.now))
  if (today) today.data = data
  else open(state, { code: 'customers.foundNothing', about: null, data })
}

type Arrived = NoticeData['delivery.arrived']
/** Quanti colli sono scesi dal camion, e dove sono finiti. */
export type Unloaded = Omit<Arrived, 'crates'>
/**
 * Un avviso solo al giorno, che dice l'ultima consegna: quella nuova prende il posto di quella di prima, e torna da leggere (SC-131). Due
 * camion nello stesso momento sono una consegna sola.
 */
export function goodsArrived(state: State, arrived: Arrived): void {
  const today = arrivedOn(state, state.now)
  if (!today) return open(state, { code: 'delivery.arrived', about: null, data: arrived })
  today.data = today.since === state.now ? plus(today.data, arrived) : arrived
  today.since = state.now
  today.until = null
  today.read = false
}
/** Ciò che scende più tardi dal camion era già arrivato: se è dell'ultima consegna il suo avviso lo conta, e non c'è niente di nuovo da leggere. */
export function goodsUnloaded(state: State, arrives: Time, down: Unloaded): void {
  const that = arrivedOn(state, arrives)
  if (that?.since === arrives) that.data = plus(that.data, { crates: 0, ...down })
}
const arrivedOn = ({ notices }: State, at: Time): Extract<NoticeState, { readonly code: 'delivery.arrived' }> | undefined =>
  notices.find((notice) => notice.code === 'delivery.arrived' && dayOf(notice.since) === dayOf(at)) as Extract<NoticeState, { readonly code: 'delivery.arrived' }> | undefined
const plus = (a: Arrived, b: Arrived): Arrived => ({ crates: a.crates + b.crates, stockroom: a.stockroom + b.stockroom, dock: a.dock + b.dock })
