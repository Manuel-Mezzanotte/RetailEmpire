// «Registro» (SC-89).
import { DAY, hours, minutes } from '../../../catalog'
import type { Cents } from '../../../shared/basics'
import type { LedgerPage, LedgerRow } from '../../../shared/pages/ledger'
import type { Examples } from './index'

const page = 'ledger', TODAY = 34, at = (TODAY - 1) * DAY + hours(11) + minutes(24)

type Move = Omit<LedgerRow, 'after'>
const repeat = (times: number, amount: Cents): Cents[] => Array.from({ length: times }, () => amount)
/** I quaranta scontrini di un giorno: 26 di latte, 12 di riso, 4 di burro e 8 di yogurt, uno o due pezzi a testa. Fanno 98,80 €. */
const RECEIPTS = [...repeat(2, 470), ...repeat(8, 270), ...repeat(16, 160), ...repeat(12, 300), ...repeat(2, 310)]
/** Un giorno: la mattina un ordine, poi uno scontrino ogni 17 minuti dalle 08:20. */
function movesOf(day: number): Move[] {
  const start = (day - 1) * DAY
  // oggi quattordici colli di latte, gli altri giorni uno di riso, uno di latte e uno di burro; con il trasporto (ME-25)
  const order: Move = { at: start + hours(8) + minutes(day === TODAY ? 40 : 5), kind: 'goods', thing: null, order: day === TODAY ? { products: 1, crates: 14 } : { products: 3, crates: 3 }, amount: day === TODAY ? -21_010 : -7_040 }
  const sales = RECEIPTS.map((_, turn): Move => ({ at: start + hours(8) + minutes(20 + 17 * turn), kind: 'sale', thing: null, order: null, amount: RECEIPTS[(turn * 7) % RECEIPTS.length] }))
  const furniture: Move[] = day !== 32 ? [] : [
    { at: start + hours(15) + minutes(5), kind: 'resale', thing: 'wall-shelf-small', order: null, amount: 4_500 }, { at: start + hours(15) + minutes(6), kind: 'furniture', thing: 'gondola-small', order: null, amount: -35_000 },
  ]
  return [order, ...sales, ...furniture].filter((move) => move.at <= at).sort((a, b) => b.at - a.at)
}
const days = (from: number, to: number): number[] => Array.from({ length: from - to + 1 }, (_, turn) => from - turn)
/** Dal più recente, con il saldo dopo ognuno: l'ultimo è quello della barra. */
function rowsFrom(balance: Cents): LedgerRow[] {
  let after = balance
  return days(TODAY, TODAY - 7).flatMap(movesOf).map((move) => { const row = { ...move, after }; after -= move.amount; return row })
}

export const ledger: Examples<LedgerPage> = {
  /** Gli ultimi otto giorni, riga per riga, fino al saldo della barra di SC-28. Di quelli prima, il totale di ogni voce (SO-29). */
  full: {
    page, at, choices: ['dept-pantry', 'dept-chilled'], rows: rowsFrom(3_648_000),
    days: days(TODAY - 8, 1).map((day) => ({ day, totals: [{ kind: 'sale', amount: 9_880 }, { kind: 'goods', amount: -7_040 }, ...(day % 5 === 0 ? [{ kind: 'furniture', amount: -125_000 } as const] : [])] })),
  },
  empty: { page, at: hours(7), choices: [], rows: [], days: [] },
}
