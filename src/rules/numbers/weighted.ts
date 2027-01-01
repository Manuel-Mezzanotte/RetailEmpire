// Scegliere una cosa sola fra tante, e la radice di un intero (docs/tecnica/regole.md, 4 e 5).
import { pick, type Stream } from '../../shared/dice'

/** Quale esce a sorte, se ognuna pesa così: si mettono in fila i pesi, interi, e si tira un numero fino alla loro somma. Dà il suo posto, da 0. */
export function weighted(weights: readonly number[], seed: number, stream: Stream, a?: number, b?: number, c?: number): number {
  let left = pick(weights.reduce((sum, weight) => sum + weight, 0), seed, stream, a, b, c)
  for (const [place, weight] of weights.entries()) {
    if (left < weight) return place
    left -= weight
  }
  throw new Error(`sorte: fra i pesi ${weights.join(', ')} non esce nessuno`)
}
/** La radice intera di un intero: si parte dall'alto e ci si avvicina, senza mai passare sotto. `Math.sqrt` può cambiare da un browser all'altro. */
export function isqrt(whole: number): number {
  let root = whole
  while (root * root > whole) root = Math.floor((root + Math.floor(whole / root)) / 2)
  return root
}
