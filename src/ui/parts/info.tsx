'use client'

import { Popover } from '@base-ui/react/popover'
import { cn } from 'cn'
import { Info as InfoShape } from 'lucide-react'
import { useRef, type ReactNode, type RefObject } from 'react'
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
  /** La fila di tasti di cui fa parte: allora è un tasto anche lei, e ciò che spiega, una tabella, si apre sopra tutta la fila. */
  readonly above?: RefObject<HTMLElement | null>
  /** Quanto è grande, se è un tasto. */
  readonly className?: string
}

/** La piccola ⓘ (SC-08): si legge passandoci sopra, o con un clic. In una pagina ce ne sono al massimo tre. */
export function Info({ about, children, onManual, above, className }: InfoProps) {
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
          'shrink-0 cursor-pointer place-items-center',
          above ? 'press grid rounded-[14px]' : 'inline-grid size-8 rounded-full align-middle text-muted-foreground transition-colors hover:text-foreground data-popup-open:text-foreground',
          className,
        )}
      >
        <Icon of={InfoShape} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner {...above && { anchor: above, side: 'top', align: 'start', alignOffset: -6 }} sideOffset={above ? 12 : 8} collisionPadding={8} className="z-50">
          <Popover.Popup
            // con il mouse nessun pulsante resta scelto; con la tastiera si entra, e uscendo si torna alla ⓘ
            initialFocus={() => byKeyboard.current}
            finalFocus={() => byKeyboard.current}
            className={cn('tile flex flex-col items-start gap-2 text-base leading-snug outline-none', above ? 'px-5 pt-2.5 pb-3.5' : 'max-w-85 p-3.5 pb-4', 'shadow-[0_3px_0_var(--edge),0_0_0_4px_var(--color-tray-low),0_16px_28px_rgb(20_40_70/35%)]')}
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
