// «Conto» (SC-86): il conto di un giorno, con le caselle di SO-34 e chi è uscito senza comprare.
import type { Cents } from '../../shared/basics'
import type { PageRequest } from '../../shared/pages'
import type { AccountPage, AccountRow, Cause, PriceCase } from '../../shared/pages/account'
import { boxesOf, moneyOf, openAccount } from '../money/days'
import { toCause } from '../notices/shown'
import type { CauseTotal, DayAccount, State } from '../state'

/** Senza `of` il giorno di oggi; `null` se quel giorno non c'è stato. */
export function account(state: State, { of }: PageRequest): AccountPage | null {
  const { days } = state.money, open = openAccount(state), index = days.findIndex(({ day }) => day === (of ?? open.day)), one = days[index]
  if (!one) return null
  const causes = causesOf(state, one).sort((a, b) => b.customers - a.customers)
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
type Missing = Extract<CauseTotal, { readonly cause: 'missing' }>
type Dear = Extract<CauseTotal, { readonly cause: 'price' }>
/** Una causa per ogni prodotto che mancava. I prezzi troppo alti sono una causa sola, al posto del primo (CL-98). */
function causesOf(state: State, { causes }: DayAccount): Cause[] {
  const dear = causes.filter((one): one is Dear => one.cause === 'price')
  return causes.filter((one): one is Missing | Dear => one.cause === 'missing' || one === dear[0]).map((one) => (one.cause === 'missing' ? { ...one, goTo: toCause(state, one) } : dearOf(state, dear)))
}
/** Chi ha trovato un prezzo troppo alto, tutti insieme: quanti per ogni prodotto non si dice, perché da lì si ricava il suo prezzo giusto (decisione 100). */
function dearOf(state: State, all: readonly Dear[]): Cause {
  // l'ultimo caso; passati sette giorni le fotografie non ci sono più, e «Portami lì» apre i prezzi e basta
  const last = all.reduce<PriceCase | null>((latest, { product, moment }) => (moment && moment.at >= (latest?.at ?? 0) ? { ...moment, product } : latest), null)
  return {
    cause: 'price', customers: all.reduce((sum, { customers }) => sum + customers, 0), lost: all.reduce<Cents | null>((sum, { lost }) => (sum === null || lost === null ? null : sum + lost), 0), moment: last,
    goTo: last ? toCause(state, { cause: 'price', product: last.product }) : { page: { page: 'prices' } },
  }
}
