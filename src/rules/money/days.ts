// I conti dei giorni (SO-34): quello aperto, e ciò che ci si scrive oltre ai soldi.
import { LEDGER_DAYS } from '../../catalog'
import type { Cents } from '../../shared/basics'
import type { CauseTotal, DayAccount, State } from '../state'
import { dayOf } from '../time/clock'

/** Le righe del conto che si sommano nell'utile, nel loro ordine. */
export const PROFIT_ROWS = ['income', 'goods', 'bags', 'transport'] as const
export const profitOf = (profit: DayAccount['profit']): Cents => PROFIT_ROWS.reduce((sum, row) => sum + profit[row], 0)

export const newAccount = (day: number): DayAccount =>
  ({ day, kinds: [], profit: { income: 0, goods: 0, bags: 0, transport: 0 }, receipts: 0, causes: [], closing: 0 })
/** Il conto aperto. Si chiude a mezzanotte, non quando cambia l'ora: ciò che si paga a mezzanotte è del giorno che finisce. */
export const openAccount = ({ money }: State): DayAccount => money.days[money.days.length - 1]

/** Un cliente esce senza comprare, e la causa è questa (CL-97). */
export function gaveUp(state: State, { cause, product }: Omit<CauseTotal, 'customers'>): void {
  const { causes } = openAccount(state), same = causes.find((one) => one.cause === cause && one.product === product)
  if (same) same.customers++
  else causes.push({ cause, product, customers: 1 })
}
/** Un cliente esce senza niente perché si chiude. Non è una rinuncia: si conta a parte (CL-134). */
export function sentAway(state: State): void { openAccount(state).closing++ }

/** A mezzanotte: si chiude il conto del giorno, si apre quello nuovo, e si tolgono le righe troppo vecchie. Dà quello chiuso. */
export function closeAccount(state: State): DayAccount {
  const { money } = state, closed = openAccount(state), today = dayOf(state.now)
  money.days.push(newAccount(today))
  // riga per riga restano i sette giorni finiti prima di oggi, più oggi; degli altri resta il totale di ogni voce (SO-29)
  money.rows = money.rows.filter((row) => row.day >= today - LEDGER_DAYS)
  return closed
}
