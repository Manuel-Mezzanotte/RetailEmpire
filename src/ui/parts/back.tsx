'use client'

import { cn } from 'cn'
import { ChevronLeft } from 'lucide-react'
import { createContext, use } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { Icon } from './icon'
import { TileButton } from './tile'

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
  /** Con il nome scritto accanto, «‹ Settimana»: dove il titolo da solo non fa capire dove si torna. */
  readonly named?: boolean
  readonly className?: string
}

/** Il «‹» (SC-04): sta prima del titolo, e riporta alla pagina di prima, nello stesso punto. Il suo nome si legge fermandoci il mouse. */
export function Back({ home, named = false, className }: BackProps) {
  const way = use(CameFrom) ?? home, { words } = useTexts(parts)
  if (!way) return null
  return (
    <TileButton
      label={words.backTo({ page: way.name })} title={way.name} onClick={way.go}
      className={cn('flex h-10.5 min-w-11 shrink-0 items-center justify-center rounded-[13px] low:h-9.5', named && 'gap-1.25 pr-3.75 pl-2.25', className)}
    >
      <Icon of={ChevronLeft} bold />{named && <span>{way.name}</span>}
    </TileButton>
  )
}
