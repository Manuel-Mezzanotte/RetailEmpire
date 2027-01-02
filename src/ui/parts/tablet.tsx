'use client'

import { cn } from 'cn'
import { X, type LucideIcon } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import type { BarPage } from '@/shared/pages/bar'
import { bars, parts } from '@/text'
import { useTexts } from '../language'
import { Awning } from './awning'
import { IconButton } from './button'
import { useOwnFocus } from './focus'
import { Icon } from './icon'
import { PageGuard } from './page-guard'
import { TileButton } from './tile'
import { Balance, PauseButton } from './top-bar'
import { WaitingCount, type Waiting } from './waiting'

interface TabletProps<Section extends string> {
  readonly sections: readonly { readonly id: Section; readonly name: string; readonly icon: LucideIcon; readonly waiting?: Waiting }[]
  /** La sezione aperta e come si chiama. Le impostazioni e il manuale non stanno fra le sezioni a sinistra: lì allora nessuna è scelta. */
  readonly open: Section
  readonly name: string
  readonly onSection: (section: Section) => void
  readonly bar: BarPage | null
  readonly onPause: (on: boolean) => void
  readonly onClose: () => void
  /** Ciò che si dice per poco nella testata: un livello nuovo (AS-106). */
  readonly news?: ReactNode
  /** Le pagine della sezione aperta, o le categorie: `Tabs`. Senza, al loro posto si legge il nome della sezione. */
  readonly pages?: ReactNode
  /** Ciò che trova per primo chi usa la tastiera, per saltare ciò che non gli serve (SC-167). Finché non è scelto non si vede. */
  readonly first?: ReactNode
  /** La pagina che si sta guardando. Occupa ciò che resta del vassoio, e ciò che scorre sta in uno `Scroller`: la pagina di suo non scorre. */
  readonly children: ReactNode
}

/**
 * La pagina grande (SC-02, SC-70): un vassoio con la tenda del negozio in cima. A sinistra l'icona del gioco (AS-134) e le sezioni, in alto le pagine, il
 * saldo, l'ora, la pausa e la ✕: che il gioco è fermo qui lo dice il tasto, giallo e con ▶. Si chiude anche con un clic fuori, cioè sul negozio (SC-03): deve cominciare e finire lì. Chi sceglie
 * del testo e lascia il mouse oltre il bordo non ha chiesto di chiudere.
 */
export function Tablet<Section extends string>({ sections, open, name, onSection, bar, onPause, onClose, news, pages, first, children }: TabletProps<Section>) {
  const { close } = useTexts(parts).words, { words } = useTexts(bars).top, box = useRef<HTMLElement>(null), outside = useRef(false)
  const title = <h2 className="tile chosen flex h-10.5 items-center rounded-[14px] px-4 font-semibold low:h-9.5">{name}</h2>
  useOwnFocus(box)
  return (
    <div
      className="absolute inset-0 grid grid-rows-[minmax(0,1fr)] place-items-center px-page-side pt-page-top pb-page-bottom"
      onPointerDown={({ target, currentTarget }) => { outside.current = target === currentTarget }}
      onPointerUp={({ target, currentTarget }) => { outside.current &&= target === currentTarget }}
      onClick={() => { if (outside.current) onClose() }}
    >
      <section
        ref={box}
        role="dialog"
        aria-label={name}
        tabIndex={-1}
        // un livello a parte: ciò che dentro sta davanti, come i titoli di una tabella che scorre, non copre l'avviso che gli passa sopra (SC-129)
        className={cn(
          'tray relative isolate grid size-full max-h-page-height max-w-page-width grid-rows-[minmax(0,1fr)] grid-cols-[var(--spacing-rail)_minmax(0,1fr)] gap-4 px-4.5 pt-8 pb-5 outline-none',
          'transition-[translate,opacity] duration-200 ease-out starting:translate-y-10 starting:opacity-0 motion-reduce:transition-none',
          'low:grid-cols-[84px_minmax(0,1fr)] low:gap-3 low:px-3 low:pt-6 low:pb-3.5',
        )}
      >
        <Awning />
        {first}
        <div className="flex min-h-0 flex-col gap-4 low:gap-3">
          <span aria-hidden className="-mt-2 -mb-1.5 h-14.5 shrink-0 bg-[url(/logo/bag.webp)] bg-contain bg-center bg-no-repeat drop-shadow-[0_3px_3px_rgb(24_44_80/22%)] low:h-11.5" />
          <nav className="flex flex-col gap-4 low:gap-3">
            {sections.map((section) => (
              <TileButton
                key={section.id} as="page" chosen={section.id === open} title={section.waiting?.words} onClick={() => onSection(section.id)}
                className="relative grid h-22 place-content-center place-items-center gap-1.75 text-base leading-tight tracking-[-0.02em] low:h-20"
              >
                <Icon of={section.icon} size={30} />
                <span>{section.name}</span>
                {section.waiting && <WaitingCount of={section.waiting} className="absolute top-1.5 right-1.5" />}
              </TileButton>
            ))}
          </nav>
        </div>
        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[44px_minmax(0,1fr)] gap-4 low:grid-rows-[40px_minmax(0,1fr)] low:gap-3">
          <header className="flex items-center gap-2.5 whitespace-nowrap">
            {/* anche le categorie leggono la pagina: se si rompe resta il nome della sezione, e il gioco va avanti (SC-193) */}
            {pages ? <PageGuard key={open} instead={() => title}>{pages}</PageGuard> : title}
            <div className="ml-auto flex items-center gap-2.5">
              {news}
              {bar && (
                <>
                  <Balance balance={bar.balance} className="mr-2 text-[22px]" />
                  <b className="strong mr-1.5">{words.time(bar)}</b>
                  <PauseButton paused={bar.paused} onPause={onPause} />
                </>
              )}
              <IconButton icon={X} label={close} onClick={onClose} />
            </div>
          </header>
          <div className="min-h-0">{children}</div>
        </div>
      </section>
    </div>
  )
}
