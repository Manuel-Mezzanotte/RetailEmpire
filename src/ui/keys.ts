'use client'

// I tasti (SC-165) si ascoltano qui e basta (docs/TECNICA.md, 6). Chi ne vuole uno dice a che livello sta: risponde prima chi è più in
// alto, e se lo usa gli altri non lo vedono. Così Esc chiude una cosa alla volta: prima la conferma, poi il riquadro.
import { useEffect, useEffectEvent } from 'react'

/** Dall'alto in basso: l'avviso a tutto schermo, la conferma, il riquadro aperto, il negozio. */
const LEVELS = ['screen', 'confirm', 'panel', 'shop'] as const
export type KeyLevel = (typeof LEVELS)[number]
/** Dice se il tasto l'ha usato lui. */
type Answer = (event: KeyboardEvent) => boolean

const answers = new Map<KeyLevel, Answer[]>()

function hear(event: KeyboardEvent): void {
  // le combinazioni restano al browser (SC-166); un tasto già usato da un pezzo, come Esc in un elenco aperto, non torna a nessuno
  if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
  for (const level of LEVELS) {
    const here = (answers.get(level) ?? []).toReversed(), notice = level === 'screen' && here.length > 0
    // di più avvisi a tutto schermo se ne vede uno, l'ultimo: risponde solo lui
    if ((notice ? here.slice(0, 1) : here).some((answer) => answer(event))) {
      // un pulsante scelto con Tab non si preme anche lui
      event.preventDefault()
      return
    }
    // e sotto la partita è ferma: non le arriva niente
    if (notice) return
  }
}

/** Mette in fila chi risponde ai tasti, finché chi lo chiama è sullo schermo. */
export function useKeys(level: KeyLevel, answer: Answer): void {
  const latest = useEffectEvent(answer)
  useEffect(() => {
    const mine: Answer = (event) => latest(event)
    if (!answers.size) window.addEventListener('keydown', hear)
    answers.set(level, [...(answers.get(level) ?? []), mine])
    return () => {
      const left = (answers.get(level) ?? []).filter((other) => other !== mine)
      if (left.length) answers.set(level, left)
      else answers.delete(level)
      if (!answers.size) window.removeEventListener('keydown', hear)
    }
  }, [level])
}

/** Se con Tab si è scelto un pulsante o un collegamento: allora Invio preme quello, e ci pensa il browser. */
export const onButton = ({ target }: KeyboardEvent): boolean => target instanceof Element && target.closest('button, a') !== null
