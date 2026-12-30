'use client'

import { cn } from 'cn'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Awning } from '../parts/awning'
import { Icon } from '../parts/icon'
import { TileButton } from '../parts/tile'
import { Backdrop } from './backdrop'

interface WidePageProps {
  readonly title: string
  readonly onLeave: () => void
  /** Accanto al titolo, le pagine fra cui si sceglie. */
  readonly pages?: ReactNode
  /** Ciò che c'è sotto il titolo: prende tutto il resto del vassoio. */
  readonly children: ReactNode
}

/** Una pagina che prende tutta la finestra, per ciò che si sceglie prima di giocare: un vassoio con la tenda, come il tablet, e in alto «‹ Menu». */
export function WidePage({ title, onLeave, pages, children }: WidePageProps) {
  const { toMenu } = useTexts(entry).newGame.buttons
  return (
    <main className="relative isolate grid h-full grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden px-page-side pt-page-top pb-page-bottom low:pt-6.5">
      <Backdrop soft />
      <section
        className={cn(
          'tray relative isolate grid size-full max-h-page-height max-w-page-width grid-cols-[minmax(0,1fr)] grid-rows-[44px_minmax(0,1fr)] gap-4.5 px-5.5 pt-8 pb-5.5 [--color-urgent:var(--color-loss-on-tray)]',
          'low:grid-rows-[40px_minmax(0,1fr)] low:gap-3 low:px-4 low:pt-6.5 low:pb-3.5',
        )}
      >
        <Awning />
        <header className="flex items-start gap-2">
          <TileButton onClick={onLeave} className="flex h-10.5 shrink-0 items-center gap-1.25 rounded-[14px] pr-4 pl-2.25 low:h-9.5"><Icon of={ChevronLeft} size={21} bold /><span>{toMenu}</span></TileButton>
          <h1 className="strong ml-2 text-[27px] leading-10.5 tracking-[-0.02em] low:leading-9.5">{title}</h1>
          {pages && <div className="ml-5">{pages}</div>}
        </header>
        {children}
      </section>
    </main>
  )
}
