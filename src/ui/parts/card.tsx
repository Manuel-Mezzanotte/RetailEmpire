'use client'

import { cn } from 'cn'
import { LocateFixed, X } from 'lucide-react'
import { useId, type ReactNode, type Ref } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { Back, PageName } from './back'
import { IconButton } from './button'
import { usePoint, type Point } from './scroller'

/** Quanto è larga: la scheda di una cosa, gli avvisi, gli orari (SC-02). */
const WIDTHS = { card: 'w-card', notices: 'w-notices', opening: 'w-opening' } as const

interface CardProps {
  readonly ref?: Ref<HTMLElement>
  /** Il nome e il suo numero: «Cassa 1» (SC-55). */
  readonly name: string
  /** Una riga piccola sotto il nome: «Famiglia di 3, 17 visite». */
  readonly about?: string
  readonly width?: keyof typeof WIDTHS
  /** Ciò che sta sulla riga del titolo, prima del mirino e della ✕: «Da sistemare 3» e «Tutti», «Aperto 12 ore». */
  readonly beside?: ReactNode
  /**
   * Al posto di tutta la riga del titolo, con la sua ✕: il cartello «Chiuso» degli orari, «‹ Settimana». Il nome allora non si vede, ma chi
   * legge ad alta voce lo sente come in ogni altra finestrella.
   */
  readonly head?: ReactNode
  /** Il mirino: riporta la vista su quella cosa (SC-36). Una finestrella non lo ha: non è una cosa del negozio. */
  readonly onFind?: () => void
  /** Senza non c'è la ✕: ciò che si vede non si può chiudere, perché sta ancora succedendo. */
  readonly onClose?: () => void
  /**
   * Le tessere. Stanno in una griglia di sei colonne con gli spazi delle tavole: di suo ognuna è larga quanto la finestra, e
   * `className="col-span-3"` o `"col-span-2"` ne mette due o tre in fila.
   */
  readonly children: ReactNode
  /** I pulsanti in fondo: restano fermi mentre il resto scorre (SC-172). */
  readonly bottom?: ReactNode
  /** Dov'era arrivato a scorrere, per ritrovarlo lì tornando indietro. */
  readonly point?: Point
  /** Le tessere restano ferme, e scorre solo un elenco in mezzo a loro: lo mette chi la usa, con uno `Scroller`. */
  readonly still?: boolean
  /** `-1`: la tastiera può entrarci appena compare. */
  readonly tabIndex?: -1
  readonly className?: string
}

/**
 * Una finestrella sopra il negozio: la scheda di ciò che si è scelto, gli avvisi, gli orari (SC-02). È un vassoio senza tenda, alto quanto
 * serve; se non basta, scorre. Se ci si è arrivati da un'altra pagina, prima del nome c'è il «‹» che ci riporta (SC-04).
 */
export function Card({ ref, name, about, width = 'card', beside, head, onFind, onClose, children, bottom, point, still = false, tabIndex, className }: CardProps) {
  const { close, showIt } = useTexts(parts).words, id = useId(), body = usePoint(point)
  return (
    <section
      ref={ref}
      aria-labelledby={id}
      tabIndex={tabIndex}
      className={cn('tray flex max-h-full flex-col p-2.5 pb-3 outline-none transition-[translate,opacity] duration-200 ease-out starting:translate-x-6 starting:opacity-0 motion-reduce:transition-none low:p-2 low:pb-2.5', WIDTHS[width], className)}
    >
      {head ? <header className="shrink-0"><h2 id={id} className="sr-only">{name}</h2>{head}</header> : (
        <header className="flex min-h-10.5 shrink-0 items-center gap-2.25 pl-1.5 low:min-h-9.5">
          <Back className="-ml-1.5" />
          {about
            ? <div className="mr-auto min-w-0 leading-[1.16]"><h2 id={id} className="strong text-xl leading-[1.16]">{name}</h2><p className="text-lg leading-[1.16] text-muted-foreground">{about}</p></div>
            : <h2 id={id} className="strong mr-auto text-lg leading-[1.1] text-balance">{name}</h2>}
          {beside}
          {onFind && <IconButton icon={LocateFixed} label={showIt} onClick={onFind} />}
          {onClose && <IconButton icon={X} label={close} onClick={onClose} />}
        </header>
      )}
      <PageName value={name}>
        {/* i margini negativi lasciano posto a ciò che sporge da una tessera, che se no il riquadro che scorre taglierebbe */}
        <div ref={body} className={cn('-mx-2.5 mt-1.5 -mb-1 min-h-0 px-2.5 pt-1.5 pb-2.5 low:-mx-2 low:mt-1 low:px-2', still ? 'flex flex-col gap-2.75 low:gap-2.25' : 'card-tiles scrolls')}>{children}</div>
        {bottom && <footer className="shrink-0 pt-2.5">{bottom}</footer>}
      </PageName>
    </section>
  )
}
