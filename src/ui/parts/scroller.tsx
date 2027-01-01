'use client'

import { cn } from 'cn'
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useKeys } from '../keys'

/** Quanto scorre un tasto: una riga, o quasi tutto ciò che si vede, così resta una riga da cui riprendere a leggere. */
const LINE = 48, MOST = 0.9

/** Fin dove si è scesi in un elenco. Chi lo tiene da parte ritrova l'elenco dov'era (SC-14). */
export interface Point { top: number }

interface ScrollerProps {
  readonly children: ReactNode
  readonly className?: string
  readonly point?: Point
}

/**
 * Ciò che nel tablet scorre, con la barra a destra, mentre titolo, ✕ e pulsanti in fondo restano fermi (SC-72, SC-172). Le frecce e Pag su e giù lo muovono dovunque sia
 * la tastiera (SC-166): dopo un clic non è più da nessuna parte, e il browser non saprebbe che cosa far scorrere.
 */
export function Scroller({ children, className, point }: ScrollerProps) {
  const box = usePoint(point)
  useKeys('panel', ({ key }) => {
    const { current } = box
    if (!current) return false
    const page = current.clientHeight * MOST, top = { ArrowUp: -LINE, ArrowDown: LINE, PageUp: -page, PageDown: page }[key]
    if (top === undefined) return false
    current.scrollBy({ top })
    return true
  })
  // i margini negativi lasciano posto a ciò che sporge da una tessera: il bordo di ciò che si sceglie con Tab, il segno di un avviso, lo
  // spessore. Il posto della barra c'è sempre: se comparisse a metà ricerca, le tessere si stringerebbero
  return <div ref={box} className={cn('scrolls -mt-2 -mb-1.5 -ml-2 min-h-0 flex-1 pt-2 pr-3 pb-2.5 pl-2 [scrollbar-gutter:stable]', className)}>{children}</div>
}

/** Per un riquadro che scorre: lo riporta dov'era, e da lì in poi lo segue. */
export function usePoint(point?: Point): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const { current } = box
    if (!current || !point) return
    current.scrollTop = point.top
    const follow = (): void => { point.top = current.scrollTop }
    current.addEventListener('scroll', follow, { passive: true })
    return () => {
      // chi l'ha appena mandato altrove, e il browser non l'ha ancora detto
      follow()
      current.removeEventListener('scroll', follow)
    }
  }, [point])
  return box
}
