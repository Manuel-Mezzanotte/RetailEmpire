'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { format, parts } from '@/text'
import { useLanguage, useTexts } from '../language'
import { IconButton } from './button'

interface PagerProps {
  /** Quella che si vede, da 0. */
  readonly page: number
  readonly pages: number
  readonly onPage: (page: number) => void
}

/** «‹ 1 / 2 ›» (SC-72). Con una pagina sola non c'è: un pulsante che non fa niente non si vede (SC-15). */
export function Pager({ page, pages, onPage }: PagerProps) {
  const { words } = useTexts(parts), { outOf } = format[useLanguage()]
  if (pages < 2) return null
  // alle due estremità la freccia resta al suo posto, invisibile: i numeri non si spostano sotto il mouse
  return (
    <div className="flex items-center gap-1">
      <IconButton icon={ChevronLeft} label={words.previousPage} onClick={() => onPage(page - 1)} className={page === 0 ? 'invisible' : undefined} />
      <span className="min-w-14 text-center font-semibold" aria-live="polite">{outOf(page + 1, pages)}</span>
      <IconButton icon={ChevronRight} label={words.nextPage} onClick={() => onPage(page + 1)} className={page === pages - 1 ? 'invisible' : undefined} />
    </div>
  )
}
