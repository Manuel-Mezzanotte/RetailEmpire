'use client'

import { cn } from 'cn'
import { LocateFixed, X } from 'lucide-react'
import { useId, type ReactNode, type Ref } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { Back, PageName } from './back'
import { IconButton } from './button'
import { usePoint, type Point } from './scroller'

interface CardProps {
  readonly ref?: Ref<HTMLElement>
  /** Il nome e il suo numero: «Cassa 1» (SC-55). */
  readonly name: string
  /** Il mirino: riporta la vista su quella cosa (SC-36). Una finestrella non lo ha: non è una cosa del negozio. */
  readonly onFind?: () => void
  /** Senza non c'è la ✕: ciò che si vede non si può chiudere, perché sta ancora succedendo. */
  readonly onClose?: () => void
  readonly children: ReactNode
  /** I pulsanti in fondo: restano fermi mentre il resto scorre (SC-172). */
  readonly bottom?: ReactNode
  /** Dov'era arrivato a scorrere, per ritrovarlo lì tornando indietro. */
  readonly point?: Point
  /** `-1`: la tastiera può entrarci appena compare. */
  readonly tabIndex?: -1
  readonly className?: string
}

/**
 * La scheda di ciò che si è scelto: è il tablet, tenuto piccolo da una parte (SC-02). Alta quanto serve; se non basta, scorre. Se ci si è
 * arrivati da un'altra pagina, sopra il nome c'è il «‹» che ci riporta (SC-04). Una finestrella è fatta uguale, e scende dal suo pulsante.
 */
export function Card({ ref, name, onFind, onClose, children, bottom, point, tabIndex, className }: CardProps) {
  const { close, showIt } = useTexts(parts).words, id = useId(), body = usePoint(point)
  return (
    <section
      ref={ref}
      aria-labelledby={id}
      tabIndex={tabIndex}
      className={cn('flex max-h-full w-card flex-col overflow-hidden rounded-3xl bg-frame p-1.5 pt-0 text-white shadow-2xl outline-none [--color-ring:var(--color-bar-balance)] transition-[translate,opacity] duration-200 ease-out starting:translate-x-6 starting:opacity-0 motion-reduce:transition-none', className)}
    >
      <Back className="mt-1 -mb-1 self-start rounded-xl text-white/90 hover:bg-white/15" />
      <header className="flex items-center gap-1 py-1 pl-3">
        <h2 id={id} className="mr-auto py-1 font-semibold text-balance">{name}</h2>
        {onFind && <IconButton icon={LocateFixed} label={showIt} onClick={onFind} className="shrink-0 hover:bg-white/15" />}
        {onClose && <IconButton icon={X} label={close} onClick={onClose} className="shrink-0 hover:bg-white/15" />}
      </header>
      <div className="flex min-h-0 flex-col rounded-[1.125rem] bg-background text-foreground [--color-ring:var(--color-primary)]">
        <PageName value={name}>
          <div ref={body} className="min-h-0 overflow-y-auto overscroll-contain p-3">{children}</div>
          {bottom && <footer className="shrink-0 border-t border-border p-3">{bottom}</footer>}
        </PageName>
      </div>
    </section>
  )
}
