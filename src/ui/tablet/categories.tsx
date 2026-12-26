'use client'

import type { ReactNode } from 'react'
import { leaveAfterClick } from '../parts/button'

interface CategoriesProps {
  readonly label: string
  readonly children: ReactNode
  /** Ciò che sta in fondo, staccato dalle categorie. */
  readonly bottom?: ReactNode
}

/** A sinistra, quando servono, le categorie (SC-70): servono a girare, come i reparti di un negozio (SC-09). */
export function Categories({ label, children, bottom }: CategoriesProps) {
  return (
    <nav aria-label={label} className="flex w-categories shrink-0 flex-col gap-1 overflow-y-auto overscroll-contain border-r border-border p-3">
      {children}
      {bottom && <div className="mt-auto flex flex-col pt-3">{bottom}</div>}
    </nav>
  )
}

interface CategoryButtonProps {
  readonly children: string
  /** Quante cose ci sono dentro, se lo si vuole sapere prima di aprirla: «Ordini inviati 1». */
  readonly count?: string
  readonly chosen: boolean
  readonly onClick: () => void
}

export function CategoryButton({ children, count, chosen, onClick }: CategoryButtonProps) {
  return (
    <button
      type="button"
      aria-current={chosen || undefined}
      className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left font-semibold transition-colors hover:bg-accent aria-current:bg-primary aria-current:text-primary-foreground"
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      {children}
      {count && <span className="shrink-0 tabular-nums">{count}</span>}
    </button>
  )
}
