// Misurare quanto tempo ci mette qualcosa (docs/TECNICA.md, 10). Si prende il migliore di tre giri, perché con altri programmi aperti un
// tempo può raddoppiare da solo.
import assert from 'node:assert/strict'
import type { TestContext } from 'node:test'

/** Quanti millesimi di secondo ci mette. Non guarda l'orologio: con il Mac carico conterebbe anche l'attesa del proprio turno. */
export function lasts(work: () => void): number {
  const start = process.threadCpuUsage()
  work()
  const { user, system } = process.threadCpuUsage(start)
  return (user + system) / 1000
}
/** Il migliore di tre giri, una misura alla volta. */
export function best(round: (seed: number) => Readonly<Record<string, number>>): Record<string, number> {
  const rounds = [1, 2, 3].map(round)
  return Object.fromEntries(Object.keys(rounds[0]).map((name) => [name, Math.min(...rounds.map((one) => one[name]))]))
}
/** Di ogni misura: quanto fa oggi su questo Mac, e il limite. Si ferma a cinque volte il numero di oggi, o al limite se è più basso. */
export function within(context: TestContext, measured: Readonly<Record<string, number>>, expected: Readonly<Record<string, readonly [today: number, limit: number]>>): void {
  for (const [name, [today, most]] of Object.entries(expected)) {
    const limit = Math.min(today * 5, most)
    context.diagnostic(`${name}: ${measured[name].toFixed(3)} (al massimo ${limit})`)
    assert.ok(measured[name] <= limit, `${name}: ${measured[name].toFixed(3)}, al massimo ${limit}`)
  }
}
