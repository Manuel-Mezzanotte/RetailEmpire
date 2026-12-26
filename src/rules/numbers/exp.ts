/**
 * e^x, sommando i termini della sua serie finché aggiungono qualcosa. *Perché non `Math.exp`:* l'ultima cifra può cambiare da un browser
 * all'altro, e con lei la partita (docs/tecnica/regole.md, 5).
 */
export function exp(x: number): number {
  // sotto zero i termini cambiano segno, e togliendosi a vicenda perderebbero cifre
  if (x < 0) return 1 / exp(-x)
  let sum = 1
  for (let term = x, n = 2; sum + term > sum; n++) {
    sum += term
    term *= x / n
  }
  return sum
}
