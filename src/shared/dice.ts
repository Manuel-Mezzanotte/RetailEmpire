// La sorte (docs/tecnica/regole.md, 4). Sta qui e non nelle regole perché la usa anche dress.ts (modelli.md, 8.3).
// Non c'è un generatore che va avanti: ogni tiro dipende solo da ciò che lo chiede. Solo operazioni fra interi a 32 bit, uguali in ogni browser.

/** Un flusso: ogni uso della sorte ha il suo numero, che non cambia e non si riusa. L'elenco è la tabella di regole.md, 4. */
export type Stream = number

function mix(h: number, k: number): number {
  k = Math.imul(k, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593)
  h ^= k; h = (h << 13) | (h >>> 19); return (Math.imul(h, 5) + 0xe6546b64) | 0
}
/** Un intero da 0 a 4 294 967 295, sempre lo stesso per gli stessi numeri. */
export function roll(seed: number, stream: Stream, a = 0, b = 0, c = 0): number {
  let h = seed | 0
  h = mix(h, stream); h = mix(h, a); h = mix(h, b); h = mix(h, c)
  h ^= 16; h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
/** Un intero da 0 a n−1. */
export const pick = (n: number, seed: number, stream: Stream, a?: number, b?: number, c?: number): number =>
  Math.floor((roll(seed, stream, a, b, c) * n) / 4294967296)
/** Da un id del catalogo a un numero. Non cambia mai: cambierebbero tutte le liste della spesa. */
export function textId(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = mix(h, id.charCodeAt(i))
  return h
}
