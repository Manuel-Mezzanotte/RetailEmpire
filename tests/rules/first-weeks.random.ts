// Le prime settimane (capitolo 5, SO-71): tre giocatori finti, venti partite ciascuno, tre settimane di gioco con le regole vere. I numeri sono
// riscritti a mano dalla tabella del capitolo. Se una prova cade, il gioco si è fatto più facile o più difficile: si guarda SO-76.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Played } from './player'
import { STYLES, play } from './player'

const GAMES = 20, WEEK = 7
/** Di quanto si può sbagliare nelle prime settimane (SO-78). Un giorno solo, o due, li sposta la voglia di comprare di quella sera. */
const OFF = 0.3, FEW_DAYS = 2

const EXPECTED = {
  expert: { third: 0, fridge: 11, rack: 12, profit: [51, 86, 115, 173] },
  normal: { third: 1, fridge: 11, rack: 12, profit: [38, 82, 106, 169] },
  calm: { third: 2, fridge: 17, rack: 6, profit: [23, 69, 100, 123] },
} as const
const NAMES = { expert: 'l’esperto', normal: 'il giocatore normale', calm: 'il tranquillo' } as const

const mean = (all: readonly number[]): number => all.reduce((sum, one) => sum + one, 0) / all.length
/** Il giorno in cui ci è arrivata metà delle partite. Chi non ci arriva mai conta come se ci arrivasse dopo tutti. */
const half = (games: readonly Played[], what: keyof Played['days']): number => games.map(({ days }) => days[what] ?? Infinity).sort((a, b) => a - b)[games.length / 2 - 1]

for (const who of ['expert', 'normal', 'calm'] as const) {
  test(`SO-71: ${NAMES[who]} compra scaffali, frigo e deposito nei giorni della tabella, e guadagna quanto dice`, () => {
    const games = Array.from({ length: GAMES }, (_, i) => play(STYLES[who], i + 1, WEEK * 3)), { profit, ...days } = EXPECTED[who]
    assert.deepEqual(games.flatMap(({ wrong }) => wrong), [])
    // il secondo scaffale prima di aprire; gli altri il giorno della tabella, o lì vicino
    assert.equal(half(games, 'second'), 0)
    for (const what of ['third', 'fridge', 'rack'] as const) {
      const day = half(games, what), wanted = days[what]
      if (wanted === 0) assert.equal(day, 0, `${what} dopo l’apertura`)
      else assert.ok(day >= 1 && Math.abs(day - wanted) <= Math.max(FEW_DAYS, wanted * OFF), `${what}: giorno ${day}, non ${wanted}`)
    }
    // l'utile del primo giorno, e quello al giorno di ogni settimana
    const earned = [games.map((one) => one.profit[0]), ...[0, 1, 2].map((week) => games.map((one) => mean(one.profit.slice(week * WEEK, (week + 1) * WEEK))))].map(mean)
    earned.forEach((much, i) => assert.ok(Math.abs(much - profit[i]) <= profit[i] * OFF, `utile ${['del primo giorno', 'della prima settimana', 'della seconda', 'della terza'][i]}: ${much.toFixed(1)} €, non ${profit[i]}`))
  })
}
