// «Registro» (SC-89): i movimenti del saldo (SO-29), dal più recente. Con un reparto scelto ci sono solo i suoi, e di ognuno la sua parte.
import { LEDGER_DAYS, getGoods } from '../../catalog'
import type { Cents } from '../../shared/basics'
import type { MoneyKind } from '../../shared/money'
import type { PageRequest } from '../../shared/pages'
import type { LedgerDay, LedgerPage, Ordered, LedgerRow as Row } from '../../shared/pages/ledger'
import { cratesOf } from '../goods/count'
import { openAccount } from '../money/days'
import type { LedgerRow, Line, State } from '../state'
import { ALL_GOODS } from './order'

/** L'ordine delle voci in un giorno di cui resta solo il totale. */
const KINDS: readonly MoneyKind[] = ['sale', 'goods', 'furniture', 'resale', 'works', 'land']

export function ledger(state: State, { show }: PageRequest): LedgerPage {
  const { rows } = state.money
  return {
    page: 'ledger', at: state.now, choices: GROUPS.filter((group) => rows.some((row) => shareOf(row, group) !== 0)),
    rows: rows.flatMap((row) => rowOf(row, show)).reverse(),
    days: show === undefined ? oldDays(state) : [],
  }
}

/** I reparti, nell'ordine di «Ordina», e in fondo i materiali. */
const GROUPS: readonly string[] = [...new Set(ALL_GOODS.map(({ id }) => groupOf(id)))]
function groupOf(product: Line['product']): string { return getGoods(product).department ?? 'supplies' }
/** La parte di un reparto: i suoi pezzi, senza il trasporto dell'ordine, che non si divide. Le buste date con la spesa sono a 0, e non contano. */
function shareOf({ kind, lines }: LedgerRow, group: string): Cents {
  const value = linesOf(lines, group).reduce((sum, { units, price }) => sum + units * price, 0)
  return kind === 'sale' ? value : 0 - value
}
const linesOf = (lines: readonly Line[], group: string | undefined): readonly Line[] => (group === undefined ? lines : lines.filter(({ product }) => groupOf(product) === group))
/** Dove un reparto non ha niente non c'è la riga. */
function rowOf(row: LedgerRow, show: string | undefined): readonly Row[] {
  const { at, kind, about, after, lines } = row, amount = show === undefined ? row.amount : shareOf(row, show)
  return amount === 0 ? [] : [{ at, kind, thing: typeof about === 'string' ? about : null, order: kind === 'goods' ? orderedIn(linesOf(lines, show)) : null, amount, after }]
}
/** Di un ordine si salvano i pezzi di ogni prodotto, una riga a testa: i colli si contano da lì. */
const orderedIn = (lines: readonly Line[]): Ordered | null => (lines.length === 0 ? null : { products: lines.length, crates: cratesOf(lines) })
/** I giorni di cui non ci sono più le righe: resta il totale di ogni voce. Un giorno senza movimenti non c'è. */
function oldDays(state: State): readonly LedgerDay[] {
  const { day: today } = openAccount(state)
  return state.money.days.filter(({ day, kinds }) => day < today - LEDGER_DAYS && kinds.length > 0)
    .map(({ day, kinds }) => ({ day, totals: KINDS.flatMap((kind) => kinds.filter((total) => total.kind === kind).map(({ amount }) => ({ kind, amount }))) }))
    .reverse()
}
