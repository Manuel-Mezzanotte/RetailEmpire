'use client'

import { useRef, type MouseEvent } from 'react'
import type { Controls } from './controls'

/** Dove un pulsante lascia il posto ad altri, e l'ultimo fa la stessa cosa: «Aggiungi», e poi «−, 1, +». Chi preme in fretta non perde un clic. */
const AGAIN = '[data-again] button:last-of-type'

/**
 * Chi è abituato ai doppi clic li fa anche qui. Il secondo vale solo sullo stesso pulsante, e se dice ancora la stessa cosa: «+1 collo» si
 * preme in fretta quante volte si vuole. Se invece il primo ha chiuso o cambiato ciò che c'era lì, il secondo premerebbe una cosa appena
 * comparsa, che nessuno ha letto. Se lì è rimasto scoperto il negozio lo ferma `controls`, perché il negozio non passa di qui.
 */
export function useOneClick({ clicked }: Pick<Controls, 'clicked'>): (event: MouseEvent) => void {
  const last = useRef<{ readonly on: EventTarget; readonly says: string | null } | null>(null)
  return (event) => {
    const { detail, target, clientX: x, clientY: y } = event, button = target instanceof Element ? target.closest('button') : null
    // un clic fatto con la tastiera ne conta zero
    if (detail === 0) return
    const now = { on: button ?? target, says: button && (button.getAttribute('aria-label') ?? button.textContent) }
    if (detail > 1 && !button?.matches(AGAIN) && (now.on !== last.current?.on || now.says !== last.current.says)) return event.stopPropagation()
    last.current = now
    clicked({ x, y })
  }
}
