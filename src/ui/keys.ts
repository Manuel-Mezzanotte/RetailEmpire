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

/** Le combinazioni restano al browser (SC-166). */
const isCombination = (event: KeyboardEvent): boolean => event.metaKey || event.ctrlKey || event.altKey
/** Se si sta scrivendo in una casella: lì una lettera è una lettera, e valgono solo Invio ed Esc (SC-166). */
const isTyping = ({ target }: KeyboardEvent): boolean => target instanceof Element && target.matches('input, textarea, select, [contenteditable]')

function hear(event: KeyboardEvent): void {
  // un tasto già usato da un pezzo, come Esc in un elenco aperto, non torna a nessuno
  if (isCombination(event) || event.defaultPrevented) return
  if (isTyping(event) && event.key !== 'Enter' && event.key !== 'Escape') return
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

/** Quali tasti sono giù, con il nome che danno senza Maiusc: `w`, `arrowup`, `shift`. */
export type HeldKeys = ReadonlySet<string>

/**
 * I tasti che valgono finché restano giù, come quelli che spostano la vista e Maiusc. `change` li riceve ogni volta che ne scende o ne sale
 * uno; quando `on` diventa falso, o si passa a un'altra finestra, riceve un elenco vuoto: nessun tasto resta giù per sempre.
 */
export function useHeldKeys(on: boolean, change: (held: HeldKeys) => void): void {
  const tell = useEffectEvent(change)
  useEffect(() => {
    if (!on) return
    // un tasto si riconosce da dove sta sulla tastiera: con Maiusc cambierebbe nome fra quando scende e quando sale
    const down = new Map<string, string>()
    const say = (): void => tell(new Set(down.values()))
    const release = (): void => {
      if (!down.size) return
      down.clear()
      say()
    }
    const press = (event: KeyboardEvent): void => {
      // sul Mac, con Cmd giù, il browser non dice più quando gli altri tasti salgono
      if (isCombination(event)) return release()
      // sotto un avviso a tutto schermo la partita è ferma: non le arriva niente
      if (event.repeat || isTyping(event) || answers.has('screen')) return
      down.set(event.code, event.key.toLowerCase())
      say()
    }
    const lift = ({ code }: KeyboardEvent): void => { if (down.delete(code)) say() }
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', lift)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', lift)
      window.removeEventListener('blur', release)
      release()
    }
  }, [on])
}
