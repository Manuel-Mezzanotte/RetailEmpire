'use client'

import { useSyncExternalStore, type ReactNode } from 'react'

const never = () => () => {}

/**
 * Ciò che si disegna solo nel browser. Il server non sa né la lingua di chi gioca né quanto è grande la sua finestra: senza, chi ha il
 * browser in inglese vedrebbe passare un attimo di italiano.
 */
export function InBrowser({ children }: { readonly children: ReactNode }): ReactNode {
  return useSyncExternalStore(never, () => true, () => false) ? children : null
}
