'use client'

import { useEffect, type RefObject } from 'react'

/** Chi usa la tastiera entra nel riquadro appena compare, e quando si chiude torna al pulsante da cui veniva. */
export function useOwnFocus(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const from = document.activeElement
    // se dentro c'è già qualcosa di scelto, come il pulsante da cui si era partiti, resta quello
    if (!box.current?.contains(from)) box.current?.focus({ preventScroll: true })
    return () => {
      // un attimo dopo, quando ciò che stava sotto si può usare di nuovo. Dopo un clic del mouse non c'era niente di scelto, e niente si sceglie (SC-167)
      queueMicrotask(() => { if (from instanceof HTMLElement && from !== document.body && from.isConnected) from.focus({ preventScroll: true }) })
    }
  }, [box])
}
