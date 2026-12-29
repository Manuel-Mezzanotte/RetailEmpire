// Come si raggruppano i movimenti del registro (SC-89). Come si vedono lo guarda ledger.game.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { MoneyKind } from '@/shared/money'
import type { LedgerRow } from '@/shared/pages/ledger'
import { byDay, type Move } from '@/ui/finance/moves'

const DAY = 1_440_000, MINUTE = 1_000
/** I movimenti di una giornata scritti dal primo, come succedono: il minuto, che cos'è, quanto. Tornano dal più recente, con il saldo dopo, come li dà il registro. */
function happened(day: number, before: number, ...moves: readonly (readonly [minute: number, kind: MoneyKind, amount: number, thing?: string])[]): LedgerRow[] {
  let after = before
  return moves.map(([minute, kind, amount, thing = null]) => ({ at: day * DAY - DAY + minute * MINUTE, kind, thing, order: kind === 'goods' ? { products: 2, crates: 5 } : null, amount, after: after += amount })).reverse()
}
const said = ({ kind, amount, after, rows }: Move): unknown[] => [kind, rows.length, amount, after]
/** Ottanta scontrini, da 0,01 € a 65,59 €: importi che in virgola mobile non farebbero una somma tonda. */
const EIGHTY = Array.from({ length: 80 }, (_, i) => [480 + i * 5, 'sale', 1 + i * 83] as const)
// 80 × 1 + 83 × (0 + 1 + … + 79) = 80 + 83 × 3 160
const THEIR_SUM = 262_360

test('SC-89: ottanta scontrini di fila sono una riga sola: la somma al centesimo, l’ora e il saldo dell’ultimo, e dentro ci sono tutti', () => {
  const rows = happened(3, 1_000, ...EIGHTY), [today, ...others] = byDay({ at: rows[0].at, rows, days: [] })
  assert.deepEqual([today.day, today.gained, today.spent, others.length, today.moves.length], [3, THEIR_SUM, 0, 0, 1])
  const [all] = today.moves
  assert.deepEqual(said(all), ['sale', 80, THEIR_SUM, 1_000 + THEIR_SUM])
  assert.deepEqual([all.at, all.rows], [rows[0].at, rows])
})

test('SC-89: un altro movimento in mezzo, o la mezzanotte, dividono gli scontrini; e il saldo di ogni riga porta a quella sopra', () => {
  const first = happened(2, 50_000, [600, 'sale', 1_000], [610, 'sale', 2_000], [620, 'goods', -30_000], [630, 'sale', 500], [1_439, 'sale', 700])
  const second = happened(3, 24_200, [0, 'sale', 900], [5, 'furniture', -15_000, 'gondola-small'], [6, 'resale', 4_500, 'gondola-small'], [7, 'sale', 100], [8, 'sale', 200])
  const [today, yesterday] = byDay({ at: 3 * DAY - 1, rows: [...second, ...first], days: [] })
  assert.deepEqual(today.moves.map(said), [['sale', 2, 300, 14_900], ['resale', 1, 4_500, 14_600], ['furniture', 1, -15_000, 10_100], ['sale', 1, 900, 25_100]])
  assert.deepEqual(yesterday.moves.map(said), [['sale', 2, 1_200, 24_200], ['goods', 1, -30_000, 23_000], ['sale', 2, 3_000, 53_000]])
  // quanta merce c'era si legge ancora, e gli scontrini uniti in una riga non ce l'hanno
  assert.deepEqual(yesterday.moves.map(({ order }) => order), [null, { products: 2, crates: 5 }, null])
  assert.deepEqual([today, yesterday].map(({ day, gained, spent }) => [day, gained, spent]), [[3, 5_700, -15_000], [2, 4_200, -30_000]])
})

test('SC-89, SO-29: quando in cima arriva uno scontrino ogni riga resta la sua, e anche a mezzanotte, quando le righe del giorno più vecchio se ne vanno: se no una aperta si chiuderebbe', () => {
  const old = happened(1, 0, [600, 'sale', 100], [610, 'goods', -50], [620, 'sale', 200]), before = happened(8, 250, [600, 'sale', 100], [610, 'goods', -50], [620, 'sale', 200])
  const more = happened(8, 250, [600, 'sale', 100], [610, 'goods', -50], [620, 'sale', 200], [630, 'sale', 300])
  const ids = (at: number, rows: LedgerRow[]): string[] => (byDay({ at, rows, days: [] }).find(({ day }) => day === 8)?.moves ?? []).map(({ id }) => id), first = ids(8 * DAY - 1, [...before, ...old])
  assert.deepEqual([ids(8 * DAY - 1, [...more, ...old]), ids(8 * DAY, more), new Set(first).size], [first, first, 3])
})

test('SC-89, SO-29: oggi c’è sempre, anche senza movimenti; di un giorno di cui resta solo il totale c’è una riga per voce, senza ora né saldo', () => {
  const [today, old, ...others] = byDay({ at: 11 * DAY, rows: [], days: [{ day: 2, totals: [{ kind: 'sale', amount: 15_380 }, { kind: 'goods', amount: -7_670 }] }] })
  assert.deepEqual([today, others], [{ day: 12, moves: [], gained: 0, spent: 0 }, []])
  assert.deepEqual([old.day, old.gained, old.spent, old.moves.map(({ kind, amount, at, after }) => [kind, amount, at, after])], [2, 15_380, -7_670, [['sale', 15_380, null, null], ['goods', -7_670, null, null]]])
})
