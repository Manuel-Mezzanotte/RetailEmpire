// I movimenti del registro (SC-89) come si leggono: giorno per giorno, e gli scontrini uno dopo l'altro in una riga sola.
import type { CatalogId, Cents, Time } from '@/shared/basics'
import type { MoneyKind } from '@/shared/money'
import type { LedgerPage, LedgerRow, Ordered } from '@/shared/pages/ledger'
import { dayOf } from '@/shared/slots'

/** Una riga: un movimento, gli scontrini fra due altri movimenti, o il totale di una voce in un giorno più vecchio, che non ha né un'ora né un saldo. */
export interface Move {
  /** Resta sua anche quando in cima ne arriva un'altra, o quando il gruppo cresce. */
  readonly id: string
  readonly kind: MoneyKind
  readonly thing: CatalogId | null
  /** Di un ordine, quanta merce. */
  readonly order: Ordered | null
  /** L'ora e il saldo sono quelli dell'ultimo movimento della riga. */
  readonly at: Time | null
  readonly amount: Cents
  readonly after: Cents | null
  /** I movimenti che ci sono dentro, dal più recente. */
  readonly rows: readonly LedgerRow[]
}
export interface MovesOfDay extends Totals {
  readonly day: number
  readonly moves: readonly Move[]
}
interface Totals { readonly gained: Cents; readonly spent: Cents }

const sum = (amounts: readonly Cents[]): Cents => amounts.reduce((all, amount) => all + amount, 0)
/** Quanto è entrato e quanto è uscito; ciò che esce è sotto zero. */
const totalsOf = (all: readonly { readonly amount: Cents }[]): Totals => ({ gained: sum(all.map(({ amount }) => Math.max(0, amount))), spent: sum(all.map(({ amount }) => Math.min(0, amount))) })

/** Dal giorno più recente. Oggi c'è sempre, anche senza movimenti: è il primo. */
export function byDay({ at, rows, days }: Pick<LedgerPage, 'at' | 'rows' | 'days'>): readonly MovesOfDay[] {
  const today = dayOf(at), all = new Map<number, Move[]>([[today, []]]), left = new Map<number, number>()
  for (const row of rows) left.set(dayOf(row.at), (left.get(dayOf(row.at)) ?? 0) + 1)
  for (const row of rows) {
    const day = dayOf(row.at), moves = all.get(day) ?? [], last = moves.at(-1), place = left.get(day) ?? 0
    // il numero si conta dal primo del suo giorno: gli altri restano loro quando in cima ne arriva uno, e quando a mezzanotte se ne va un giorno intero (SO-29)
    const id = `${day} ${place}`
    left.set(day, place - 1)
    // il gruppo finisce se in mezzo c'è un altro movimento, o se cambia il giorno
    if (row.kind === 'sale' && last?.kind === 'sale') moves[moves.length - 1] = { ...last, id, amount: last.amount + row.amount, rows: [...last.rows, row] }
    else moves.push({ ...row, id, rows: [row] })
    all.set(day, moves)
  }
  return [
    ...[...all].map(([day, moves]) => ({ day, moves, ...totalsOf(moves) })),
    ...days.map(({ day, totals }) => ({ day, moves: totals.map(({ kind, amount }): Move => ({ id: `${day} ${kind}`, kind, thing: null, order: null, at: null, amount, after: null, rows: [] })), ...totalsOf(totals) })),
  ]
}
