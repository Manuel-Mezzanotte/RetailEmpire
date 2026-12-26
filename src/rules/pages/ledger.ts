// «Registro» (SC-89): i movimenti del saldo (SO-29), dal più recente. Con un reparto scelto ci sono solo i suoi, e di ognuno la sua parte.
import { LEDGER_DAYS, getGoods } from '../../catalog'
import type { Cents } from '../../shared/basics'
import type { MoneyKind } from '../../shared/money'
import type { PageRequest } from '../../shared/pages'
import type { LedgerDay, LedgerPage, LedgerRow as Row } from '../../shared/pages/ledger'
import { openAccount } from '../money/days'
import type { LedgerRow, Line, State } from '../state'
import { ALL_GOODS } from './order'

/** L'ordine delle voci in un giorno di cui resta solo il totale. */
const KINDS: readonly MoneyKind[] = ['sale', 'goods', 'furniture', 'resale', 'works', 'land']

export function ledger(state: State, { show }: PageRequest): LedgerPage {
  const { rows } = state.money
  return {
    page: 'ledger', at: state.now, choices: GROUPS.filter((group) => rows.some((row) => shareOf(row, group) !== 0)),
    rows: rows.flatMap((row) => rowOf(row, show === undefined ? row.amount : shareOf(row, show))).reverse(),
    days: show === undefined ? oldDays(state) : [],
  }
}

/** I reparti, nell'ordine di «Ordina», e in fondo i materiali. */
const GROUPS: readonly string[] = [...new Set(ALL_GOODS.map(({ id }) => groupOf(id)))]
function groupOf(product: Line['product']): string { return getGoods(product).department ?? 'supplies' }
/** La parte di un reparto: i suoi pezzi, senza il trasporto dell'ordine, che non si divide. Le buste date con la spesa sono a 0, e non contano. */
function shareOf({ kind, lines }: LedgerRow, group: string): Cents {
  const value = lines.reduce((sum, { product, units, price }) => (groupOf(product) === group ? sum + units * price : sum), 0)
  return kind === 'sale' ? value : 0 - value
}
/** Dove un reparto non ha niente non c'è la riga. */
function rowOf({ at, kind, about, after }: LedgerRow, amount: Cents): readonly Row[] {
  return amount === 0 ? [] : [{ at, kind, thing: typeof about === 'string' ? about : null, amount, after }]
}
/** I giorni di cui non ci sono più le righe: resta il totale di ogni voce. Un giorno senza movimenti non c'è. */
function oldDays(state: State): readonly LedgerDay[] {
  const { day: today } = openAccount(state)
  return state.money.days.filter(({ day, kinds }) => day < today - LEDGER_DAYS && kinds.length > 0)
    .map(({ day, kinds }) => ({ day, totals: KINDS.flatMap((kind) => kinds.filter((total) => total.kind === kind).map(({ amount }) => ({ kind, amount }))) }))
    .reverse()
}
