// Che cosa si è venduto di ogni prodotto: un giorno alla volta per 56 giorni, poi una settimana alla volta (SO-77; docs/tecnica/salvataggi.md, 1).
// Ci sono anche le buste di carta uscite, che non si pagano. Lo legge chi guarda indietro: per quanti giorni basta una merce (SO-33), e le vendite.
import { LEDGER_DAYS, SALES_DAYS, WEEK_DAYS } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import type { Line, SoldState, State } from '../state'
import { dayOf, weekdayOf } from '../time/clock'

/** Uno scontrino: ogni suo pezzo va fra quelli di oggi. */
export function sold(state: State, lines: readonly Line[]): void {
  const { days } = state.history.sales
  addTo(days[days.length - 1].goods, lines.map(({ product, units, price }) => ({ product, units, income: units * price })))
}
/** Una riga a prodotto, in ordine di nome. */
function addTo(goods: SoldState[], more: readonly Readonly<SoldState>[]): void {
  for (const { product, units, income } of more) {
    const place = goods.findIndex((one) => one.product >= product), one = goods[place]
    if (one?.product === product) { one.units += units; one.income += income }
    else goods.splice(place < 0 ? goods.length : place, 0, { product, units, income })
  }
}

/**
 * A mezzanotte comincia il giorno nuovo. Una settimana diventa una riga sola quando anche la sua domenica ha più di 56 giorni 💡. Quella in cui
 * si sono cominciati a contare può essere più corta: la somma è la sua lo stesso.
 */
export function turnPage({ history: { sales }, now }: State): void {
  const today = dayOf(now), { days, weeks } = sales, [{ day: from }] = days, left = WEEK_DAYS - weekdayOf(from)
  days.push({ day: today, goods: [] })
  if (from + left - 1 >= today - SALES_DAYS) return
  const week = { from, goods: [] as SoldState[] }
  for (const { goods } of days.splice(0, left)) addTo(week.goods, goods)
  weeks.push(week)
}

/** I giorni finiti dell'ultima settimana, all'inizio quelli che ci sono: una media al giorno si fa solo con quelli. */
const lastWeek = ({ history: { sales }, now }: State): readonly { readonly goods: readonly SoldState[] }[] => {
  const today = dayOf(now)
  return sales.days.filter(({ day }) => day < today && day >= today - LEDGER_DAYS)
}
/** Quanti pezzi se ne sono venduti in quei giorni (SC-84). */
export const soldBefore = (state: State, product: CatalogId): number => sumIn(state, (one) => (one.product === product ? one.units : 0))
/** Quanto si è incassato in media in un giorno di quelli (SO-33): con un prodotto, o con tutti. Il primo giorno non ce n'è ancora uno, e vale zero. */
export const incomeADay = (state: State, product: CatalogId | null = null): Cents =>
  Math.round(sumIn(state, (one) => (product === null || one.product === product ? one.income : 0)) / Math.max(1, lastWeek(state).length))
/** Per quanti giorni interi bastano dei pezzi, a venderne quanti in quei giorni (SO-33); `null`: non se n'è venduto nessuno, e si legge «–». */
export function lastsFor(state: State, product: CatalogId, units: number): number | null {
  const many = soldBefore(state, product)
  return many === 0 ? null : Math.floor((units * lastWeek(state).length) / many)
}
const sumIn = (state: State, read: (one: SoldState) => number): number => lastWeek(state).reduce((all, { goods }) => goods.reduce((sum, one) => sum + read(one), all), 0)
