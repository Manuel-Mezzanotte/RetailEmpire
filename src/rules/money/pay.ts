// L'unico posto che muove i soldi (docs/tecnica/regole.md, 6).
import { LEDGER_DAYS } from '../../catalog'
import type { CatalogId, Cents, Id } from '../../shared/basics'
import type { DayAccount, State } from '../state'
import { dayOf } from '../time/clock'
import { tell } from '../view/news'

/** Un pagamento, con ciò che serve a sapere quanto pesa sull'utile (SO-17). `amount` è quanto cambia il saldo: sotto zero se si paga. */
export type Payment = Readonly<{ amount: Cents; about: Id | CatalogId | null } & (
  | { kind: 'sale'; cost: Cents }             // quanto erano costati i pezzi venduti (SO-19)
  | { kind: 'goods'; transport: Cents }       // quanto del pagamento è trasporto
  | { kind: 'furniture' | 'works' | 'land' | 'resale' }
)>

/** Quanto cambia l'utile. La merce ordinata pesa quando si vende, il trasporto subito; arredi, lavori e terreni mai. */
function profitOf(payment: Payment): Cents {
  switch (payment.kind) {
    case 'sale': return payment.amount - payment.cost
    case 'goods': return 0 - payment.transport
    default: return 0
  }
}

/** Il conto del giorno aperto. Si chiude a mezzanotte, non quando cambia l'ora: ciò che si paga a mezzanotte è del giorno che finisce. */
const openAccount = (state: State): DayAccount => state.money.days[state.money.days.length - 1]

/** Scrive la riga del registro e cambia il saldo, insieme. Chi chiama ha già controllato: qui non si rifiuta più niente. */
export function pay(state: State, payment: Payment): void {
  const { money, now } = state
  const { kind, amount, about } = payment
  const account = openAccount(state), profit = profitOf(payment)
  // con un costo della merce o un trasporto a metà di un centesimo a metà è anche l'utile
  for (const [what, cents] of [['muove', amount], ['cambia l’utile di', profit]] as const) {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`soldi: ${kind} ${what} ${cents} centesimi, e non è un numero intero`)
  }
  money.balance += amount
  money.rows.push({ day: account.day, at: now, kind, amount, profit, after: money.balance, about })
  const total = account.kinds.find((entry) => entry.kind === kind)
  if (total) { total.amount += amount; total.profit += profit }
  else account.kinds.push({ kind, amount, profit })
  tell(state, { is: 'balance', at: now, now: money.balance })
}

/** A mezzanotte: si chiude il conto del giorno, si apre quello nuovo, e si tolgono le righe troppo vecchie. Dà quello chiuso. */
export function closeAccount(state: State): DayAccount {
  const { money } = state, closed = openAccount(state)
  const today = dayOf(state.now)
  money.days.push({ day: today, kinds: [] })
  // riga per riga restano i sette giorni finiti prima di oggi, più oggi; degli altri resta il totale di ogni voce (SO-29)
  money.rows = money.rows.filter((row) => row.day >= today - LEDGER_DAYS)
  return closed
}
