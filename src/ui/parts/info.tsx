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
  /** Nella barra in alto, che è bassa. */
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
          'inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-full align-middle transition-colors',
          onBar && 'size-7',
          'text-muted-foreground hover:text-foreground data-popup-open:text-foreground',
        )}
      >
        <Icon of={InfoShape} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} collisionPadding={8} className="z-50">
          <Popover.Popup
            // con il mouse nessun pulsante resta scelto; con la tastiera si entra, e uscendo si torna alla ⓘ
            initialFocus={() => byKeyboard.current}
            finalFocus={() => byKeyboard.current}
            className="tile flex max-w-85 flex-col items-start gap-2 p-3.5 pb-4 text-base leading-snug shadow-[0_3px_0_var(--edge),0_0_0_4px_var(--color-tray-low),0_16px_28px_rgb(20_40_70/35%)] outline-none"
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
