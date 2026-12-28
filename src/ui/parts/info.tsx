'use client'

import { Popover } from '@base-ui/react/popover'
import { cn } from 'cn'
import { Info as InfoShape } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { parts } from '@/text'
import { useTexts } from '../language'
import { leaveAfterClick } from './button'
import { Icon } from './icon'

interface InfoProps {
  /** Il numero o il titolo che si spiega: lo dice chi legge ad alta voce. */
  readonly about: string
  /** Al massimo due frasi, o una tabella piccola. */
  readonly children: ReactNode
  /** Apre la voce del manuale. */
  readonly onManual?: () => void
  /** Sul vetro scuro delle barre. */
  readonly onBar?: boolean
}

/** La piccola ⓘ (SC-08): si legge passandoci sopra, o con un clic. In una pagina ce ne sono al massimo tre. */
export function Info({ about, children, onManual, onBar = false }: InfoProps) {
  const { buttons, words } = useTexts(parts), byKeyboard = useRef(false)
  return (
    <Popover.Root onOpenChange={(open, { event }) => { if (open) byKeyboard.current = event instanceof MouseEvent && event.type === 'click' && event.detail === 0 }}>
      <Popover.Trigger
        openOnHover
        delay={150}
        closeDelay={150}
        aria-label={words.explain({ about })}
        onClick={leaveAfterClick}
        className={cn(
          'inline-grid size-8 cursor-pointer place-items-center rounded-full align-middle transition-colors',
          onBar ? 'text-white/80 hover:text-white data-popup-open:text-white' : 'text-muted-foreground hover:text-foreground data-popup-open:text-foreground',
        )}
      >
        <Icon of={InfoShape} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={4} collisionPadding={8} className="z-50">
          <Popover.Popup
            // con il mouse nessun pulsante resta scelto; con la tastiera si entra, e uscendo si torna alla ⓘ
            initialFocus={() => byKeyboard.current}
            finalFocus={() => byKeyboard.current}
            className="flex max-w-80 flex-col items-start gap-2 rounded-xl border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg outline-none"
          >
            <div>{children}</div>
            {/* si legge come un collegamento, ma si prende come gli altri pulsanti: alto 32 (SC-171) */}
            {onManual && <button type="button" onClick={onManual} className="-my-1.5 min-h-8 cursor-pointer rounded text-left font-semibold text-primary underline-offset-4 hover:underline">{buttons.manual}</button>}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
