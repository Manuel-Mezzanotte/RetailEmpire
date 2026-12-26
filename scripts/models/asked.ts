// Che cosa si è chiesto a `npm run models:check`. Una parola che non si capisce ferma tutto: se no «10 file a posto» sembrerebbe la
// risposta a una domanda che nessuno ha letto.
export interface Asked { readonly phase: number | null; readonly all: boolean }

const EXAMPLE = 'npm run models:check -- --phase 1'

/** Le parole dopo `--`. `last`: l'ultima fase del catalogo. Se c'è qualcosa che non va, una frase che dice che cosa. */
export function asked(words: readonly string[], last: number): Asked | string {
  const at = words.indexOf('--phase'), written = at < 0 ? undefined : words[at + 1]
  const strange = words.filter((word, i) => word !== '--phase' && word !== '--all' && !(at >= 0 && i === at + 1))
  if (strange.length) return `Non so che cosa vuol dire «${strange.join(' ')}». Si può scrivere: ${EXAMPLE}, e in fondo --all.`
  if (at < 0) return words.length ? `Di quale fase? Con --all serve anche --phase: ${EXAMPLE} --all` : { phase: null, all: false }
  if (!/^[1-9]\d*$/.test(written ?? '')) return `Di quale fase? Per esempio: ${EXAMPLE}`
  return Number(written) > last ? `La fase ${written} non c'è: nel catalogo si arriva alla ${last}.` : { phase: Number(written), all: words.includes('--all') }
}
