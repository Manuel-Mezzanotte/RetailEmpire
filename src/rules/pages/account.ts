// «Conto» (SC-86): il conto di un giorno, con le caselle di SO-34 e chi è uscito senza comprare.
import type { PageRequest } from '../../shared/pages'
import type { AccountPage, AccountRow, Cause } from '../../shared/pages/account'
import { boxesOf, moneyOf, openAccount } from '../money/days'
import { toMissing } from '../notices/shown'
import type { CauseTotal, DayAccount, State } from '../state'

/** Senza `of` il giorno di oggi; `null` se quel giorno non c'è stato. */
export function account(state: State, { of }: PageRequest): AccountPage | null {
  const { days } = state.money, open = openAccount(state), index = days.findIndex(({ day }) => day === (of ?? open.day)), one = days[index]
  if (!one) return null
  const causes = one.causes.map((cause) => causeOf(state, cause)).sort((a, b) => b.customers - a.customers)
  return {
    page: 'account', at: state.now, day: one.day, today: one === open, previous: days[index - 1]?.day ?? null, next: days[index + 1]?.day ?? null,
    rows: rowsOf(one), receipts: one.receipts, without: causes.reduce((sum, { customers }) => sum + customers, one.closing), causes, closing: one.closing,
  }
}

/** Nel loro ordine, con il segno: ciò che esce è sotto zero. */
function rowsOf(one: DayAccount): readonly AccountRow[] {
  const { income, goods, building, transport } = boxesOf(one)
  return [
    { row: 'income', amount: income }, { row: 'goods', amount: goods }, { row: 'building', amount: building }, { row: 'transport', amount: transport },
    { row: 'total', amount: moneyOf(one) },
  ]
}
/** «Portami lì» (CL-98): per ciò che mancava dove porta anche il suo avviso; per un prezzo a «Prezzi», già su quel prodotto (SC-161). */
const causeOf = (state: State, total: CauseTotal): Cause =>
  ({ ...total, goTo: total.cause === 'missing' ? toMissing(state, total.product) : { page: { page: 'prices', of: total.product } } })
