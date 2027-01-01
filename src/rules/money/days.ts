// I conti dei giorni (SO-34): quello aperto, e ciò che ci si scrive oltre ai soldi.
import { LEDGER_DAYS } from '../../catalog'
import type { CatalogId, Cents } from '../../shared/basics'
import type { MoneyKind } from '../../shared/money'
import type { CauseMoment } from '../../shared/pages/account'
import type { DayAccount, State } from '../state'
import { dayOf } from '../time/clock'

/** In quale casella del Conto sta ogni voce del registro (SO-17, SO-34): una sola, e nessuna resta fuori. Il trasporto si toglie dal suo ordine. */
const BOX_OF: Readonly<Record<MoneyKind, 'income' | 'goods' | 'building'>> = { sale: 'income', goods: 'goods', furniture: 'building', works: 'building', land: 'building', resale: 'building' }
/** Le caselle di un giorno, con il segno: ciò che esce è sotto zero. Si ricavano anche per i giorni di una partita vecchia. */
export function boxesOf({ kinds, profit: { transport } }: DayAccount): { income: Cents; goods: Cents; building: Cents; readonly transport: Cents } {
  const boxes = { income: 0, goods: 0 - transport, building: 0, transport }
  for (const { kind, amount } of kinds) boxes[BOX_OF[kind]] += amount
  return boxes
}
/** I soldi di un giorno: di quanto è cambiato il saldo (SO-34). */
export const moneyOf = ({ kinds }: DayAccount): Cents => kinds.reduce((sum, { amount }) => sum + amount, 0)

/** Ciò che si somma nell'utile (SO-17). Il gioco lo calcola ma nella fase 1 non lo mostra: serve alle tasse, agli XP e alle statistiche (SO-16). */
export const PROFIT_ROWS = ['income', 'goods', 'bags', 'transport'] as const
export const profitOf = (profit: DayAccount['profit']): Cents => PROFIT_ROWS.reduce((sum, row) => sum + profit[row], 0)

export const newAccount = (day: number): DayAccount =>
  ({ day, kinds: [], profit: { income: 0, goods: 0, bags: 0, transport: 0 }, receipts: 0, causes: [], closing: 0 })
/** Il conto aperto. Si chiude a mezzanotte, non quando cambia l'ora: ciò che si paga a mezzanotte è del giorno che finisce. */
export const openAccount = ({ money }: State): DayAccount => money.days[money.days.length - 1]

/** Un cliente che esce senza comprare: la causa, l'articolo che gli è mancato, quanto valeva la sua lista, e com'era il negozio. */
export type Renounced = { readonly product: CatalogId; readonly lost: Cents } & CauseMoment
/** Lo conta sotto la sua causa, con gli altri di oggi (CL-55, CL-97). La fotografia che resta è la sua, che è la più recente (CL-99). */
export function gaveUp(state: State, why: Renounced): void {
  const { causes } = openAccount(state), place = causes.findIndex(({ cause, product }) => cause === why.cause && product === why.product)
  if (place < 0) return void causes.push({ ...why, customers: 1 })
  // se di qualcuno di loro non si sa quanto valeva, non si sa nemmeno di tutti: la somma degli altri sembrerebbe quella giusta
  const { customers, lost } = causes[place]
  causes[place] = { ...why, customers: customers + 1, lost: lost === null ? null : lost + why.lost }
}
/** Un cliente esce senza niente perché si chiude. Non è una rinuncia: si conta a parte (CL-134). */
export function sentAway(state: State): void { openAccount(state).closing++ }

/** Quanti pezzi se ne sono venduti nei giorni finiti che il registro tiene riga per riga: gli ultimi sette (SC-84, SO-29). */
export const soldBefore = ({ money, now }: State, product: CatalogId): number => money.rows.reduce((all, { day, kind, lines }) => (
  kind === 'sale' && day < dayOf(now) ? all + lines.reduce((sum, line) => sum + (line.product === product ? line.units : 0), 0) : all), 0)

/** A mezzanotte: si chiude il conto del giorno, si apre quello nuovo, e si tolgono le righe troppo vecchie. Dà quello chiuso. */
export function closeAccount(state: State): DayAccount {
  const { money } = state, closed = openAccount(state), today = dayOf(state.now)
  money.days.push(newAccount(today))
  // le fotografie restano quanto le righe del registro (CL-99)
  for (const { day, causes } of money.days) if (day < today - LEDGER_DAYS) causes.forEach((one, place) => { causes[place] = { ...one, moment: null } })
  // riga per riga restano i sette giorni finiti prima di oggi, più oggi; degli altri resta il totale di ogni voce (SO-29)
  money.rows = money.rows.filter((row) => row.day >= today - LEDGER_DAYS)
  return closed
}
