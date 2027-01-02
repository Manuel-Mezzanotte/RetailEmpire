// L'unico posto che muove i soldi (docs/tecnica/regole.md, 6).
import { PAPER_BAGS, getGoods } from '../../catalog'
import type { CatalogId, Cents, Id } from '../../shared/basics'
import { countOf } from '../goods/move'
import type { DayAccount, Line, State } from '../state'
import { tell } from '../view/news'
import { PROFIT_ROWS, openAccount, profitOf } from './days'
import { sold } from './sales'

export type Payment = Readonly<
  /** Un cliente paga (CL-92) alla cassa `about`: i suoi pezzi, al prezzo che ha visto (CL-64), e quante buste porta via (CL-159). */
  | { kind: 'sale'; about?: Id; lines: readonly Line[]; bags: number }
  /** Un ordine, che è una riga sola anche se arriva in due consegne (SO-29): i pezzi a quanto costano, e il trasporto. */
  | { kind: 'goods'; about: Id; lines: readonly Line[]; transport: Cents }
  /** `amount`: sotto zero se si paga. */
  | { kind: 'furniture' | 'works' | 'land' | 'resale'; about: CatalogId | null; amount: Cents }
>

/** Scrive la riga del registro, e cambia insieme il saldo e il conto del giorno. Chi chiama ha già controllato: qui non si rifiuta più niente. */
export function pay(state: State, payment: Payment): void {
  const { money, now } = state, { kind } = payment, { amount, lines, ...effect } = effectOf(payment)
  const account = openAccount(state), weighs = { income: 0, goods: 0, bags: 0, transport: 0, ...effect.weighs }
  // con un prezzo o un trasporto a metà di un centesimo a metà sarebbero anche il saldo, o l'utile
  for (const cents of [amount, ...PROFIT_ROWS.map((row) => weighs[row])]) {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`soldi: ${kind} muove ${cents} centesimi, e non è un numero intero`)
  }
  money.balance += amount
  money.rows.push({ day: account.day, at: now, kind, amount, profit: profitOf(weighs), after: money.balance, about: payment.about ?? null, lines })
  const total = account.kinds.find((entry) => entry.kind === kind)
  if (total) total.amount += amount
  else account.kinds.push({ kind, amount })
  for (const row of PROFIT_ROWS) account.profit[row] += weighs[row]
  if (kind === 'sale') {
    account.receipts++
    for (const { product, units } of lines) countOf(state, product).billed += units
    sold(state, lines)
  }
  tell(state, { is: 'balance', at: now, now: money.balance })
}

/** Che cosa muove il saldo e che cosa l'utile (SO-17). La merce pesa quando si vende, il trasporto subito; arredi, lavori e terreni mai. */
function effectOf(payment: Payment): { readonly amount: Cents; readonly weighs: Partial<DayAccount['profit']>; readonly lines: readonly Line[] } {
  switch (payment.kind) {
    case 'sale': {
      const { lines, bags } = payment, income = valueOf(lines), given: Line = { product: PAPER_BAGS, units: bags, price: 0 }
      return { amount: income, weighs: { income, goods: 0 - costOf(lines), bags: 0 - costOf([given]) }, lines: bags > 0 ? [...lines, given] : lines }
    }
    case 'goods': {
      const { lines, transport } = payment
      return { amount: 0 - valueOf(lines) - transport, weighs: { transport: 0 - transport }, lines }
    }
    default: return { amount: payment.amount, weighs: {}, lines: [] }
  }
}
const valueOf = (lines: readonly Line[]): Cents => lines.reduce((sum, { units, price }) => sum + units * price, 0)
/** Quanto erano costati: vale il catalogo, trasporto escluso (SO-19). */
const costOf = (lines: readonly Line[]): Cents => lines.reduce((sum, { product, units }) => sum + units * getGoods(product).cost, 0)
