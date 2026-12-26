'use client'

import { cn } from 'cn'
import { ChevronLeft } from 'lucide-react'
import { createContext, use } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { leaveAfterClick } from './button'
import { Icon } from './icon'

/** Una pagina a cui si può tornare: come si chiama, e come ci si torna. */
export interface WayBack { readonly name: string; readonly go: () => void }

/** Da dove si è saltati fin qui. `null` se ci si è arrivati da sé: da una sezione, o con un clic nel negozio. */
export const CameFrom = createContext<WayBack | null>(null)
/** Come si chiama la pagina in cui si sta. Chi da qui salta altrove ritrova questo nome accanto al «‹». */
export const PageName = createContext<string | null>(null)

export function usePageName(): string {
  const name = use(PageName)
  if (name === null) throw new Error('da qui si salta altrove, ma la pagina non dice come si chiama: PageName')
  return name
}

interface BackProps {
  /** Dove si torna se non si è saltati qui da un'altra pagina, come riaprendo il tablet. Senza, allora il «‹» non c'è. */
  readonly home?: WayBack
  readonly className?: string
}

/** «‹ Magazzino» (SC-04): sta all'inizio della prima riga di ogni pagina, e riporta a quella di prima, nello stesso punto. */
export function Back({ home, className }: BackProps) {
  const way = use(CameFrom) ?? home, { words } = useTexts(parts)
  if (!way) return null
  return (
    <button
      type="button"
      aria-label={words.backTo({ page: way.name })}
      className={cn('flex min-h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg pr-3 pl-1 text-left font-semibold text-primary transition-colors hover:bg-accent', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        way.go()
      }}
    >
      <Icon of={ChevronLeft} />{way.name}
    </button>
  )
}
