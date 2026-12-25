import type { ReactNode } from 'react'

/** La barra in basso (SC-28): sta nel mezzo, alta 56. Durante una posa al suo posto c'è quella della posa, che è più larga (SC-40). */
export function BottomBar({ children }: { readonly children: ReactNode }) {
  return <div className="flex min-h-bar-bottom max-w-full items-center gap-1 rounded-t-2xl on-bar px-2.5 py-1.5">{children}</div>
}
