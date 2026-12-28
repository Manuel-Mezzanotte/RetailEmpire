'use client'

import { X, type LucideIcon } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import type { BarPage } from '@/shared/pages/bar'
import { bars, parts } from '@/text'
import { useTexts } from '../language'
import { IconButton, leaveAfterClick } from './button'
import { useOwnFocus } from './focus'
import { Icon } from './icon'
import { ShopSymbol } from './shop-symbol'
import { Balance, PauseButton, Paused } from './top-bar'

interface TabletProps<Section extends string> {
  /** Il simbolo del negozio, nell'angolo (AS-48). */
  readonly symbol: number
  readonly sections: readonly { readonly id: Section; readonly name: string; readonly icon: LucideIcon }[]
  /** La sezione aperta e come si chiama. Le impostazioni non stanno fra le sezioni in cima: lì allora nessuna è accesa. */
  readonly open: Section
  readonly name: string
  readonly onSection: (section: Section) => void
  readonly bar: BarPage | null
  readonly onPause: (on: boolean) => void
  readonly onClose: () => void
  /** Ciò che si dice per poco nella testata: un livello nuovo (AS-106). */
  readonly news?: ReactNode
  /** Le pagine della sezione aperta, se sono più di una: `Tabs`. */
  readonly pages?: ReactNode
  /** La pagina che si sta guardando. Occupa lo schermo intero, e di suo scorre. */
  readonly children: ReactNode
}

/**
 * Il tablet (SC-02, SC-70): la cornice scura, con il simbolo, le sezioni, il saldo, l'ora con la pausa e la ✕, e sotto lo schermo chiaro
 * (AS-27). Si chiude anche con un clic fuori, cioè sul negozio (SC-03): deve cominciare e finire lì. Chi sceglie del testo e lascia il mouse
 * oltre il bordo non ha chiesto di chiudere.
 */
export function Tablet<Section extends string>({ symbol, sections, open, name, onSection, bar, onPause, onClose, news, pages, children }: TabletProps<Section>) {
  const { close } = useTexts(parts).words, { words } = useTexts(bars).top, box = useRef<HTMLElement>(null), outside = useRef(false)
  useOwnFocus(box)
  return (
    <div
      className="absolute inset-0 grid place-items-center bg-black/20"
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
        className="isolate flex h-tablet-height w-tablet-width flex-col overflow-hidden rounded-3xl bg-frame p-2 pt-0 text-white shadow-2xl outline-none [--color-ring:var(--color-bar-balance)] transition-[translate,opacity] duration-200 ease-out starting:translate-y-10 starting:opacity-0 motion-reduce:transition-none"
      >
        <header className="flex h-12 shrink-0 items-center gap-5 pr-1 pl-3 whitespace-nowrap">
          <ShopSymbol symbol={symbol} />
          <nav className="flex gap-1">
            {sections.map(({ id, name, icon }) => (
              <button
                key={id}
                type="button"
                aria-current={id === open ? 'page' : undefined}
                className="flex min-h-9 cursor-pointer items-center gap-2 rounded-xl px-4 font-semibold transition-colors hover:bg-white/15 aria-[current=page]:bg-background aria-[current=page]:text-foreground"
                onClick={(event) => {
                  leaveAfterClick(event)
                  onSection(id)
                }}
              >
                {/* nella finestra più stretta le sezioni hanno solo il nome (SC-170) */}
                <span className="max-[1279px]:hidden"><Icon of={icon} /></span>
                {name}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-5">
            {news}
            {bar && (
              <>
                <Balance balance={bar.balance} />
                <span className="flex items-center gap-3">
                  <span className="font-semibold">{words.time(bar)}</span>
                  {bar.paused && <Paused />}
                  <PauseButton paused={bar.paused} onPause={onPause} />
                </span>
              </>
            )}
            <IconButton icon={X} label={close} onClick={onClose} className="hover:bg-white/15" />
          </div>
        </header>
        {pages}
        <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-background text-foreground [--color-ring:var(--color-primary)]">{children}</div>
      </section>
    </div>
  )
}
