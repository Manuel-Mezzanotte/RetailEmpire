'use client'

import { Select } from '@base-ui/react/select'
import { ChevronDown } from 'lucide-react'
import { useRef } from 'react'
import { format } from '@/text'
import { useLanguage } from '../language'
import { Icon } from '../parts/icon'

interface PickTimeProps {
  /** Che ora è, per chi legge ad alta voce: «Dalle». */
  readonly label: string
  readonly value: number
  /** Le ore che si possono scegliere, in minuti dalle 00:00. */
  readonly all: readonly number[]
  readonly onPick: (time: number) => void
}

/** Un'ora di una fascia: un pulsante che la dice, e cliccandolo l'elenco di quelle che vanno bene. */
export function PickTime({ label, value, all, onPick }: PickTimeProps) {
  const { clock } = format[useLanguage()], byKeyboard = useRef(false)
  return (
    <Select.Root modal={false} value={value} onValueChange={(time) => { if (time !== null && time !== value) onPick(time) }} onOpenChange={(open, { event }) => { if (open) byKeyboard.current = event instanceof KeyboardEvent }}>
      <Select.Trigger aria-label={label} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-input bg-secondary px-3 py-1 font-semibold text-secondary-foreground tabular-nums transition-colors hover:bg-accent data-popup-open:bg-accent">
        {clock(value)}<Icon of={ChevronDown} size={16} />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner sideOffset={4} align="start" alignItemWithTrigger={false} className="z-50">
          {/* con il mouse, alla fine il pulsante non resta scelto: se no Spazio riaprirebbe l'elenco invece di fermare il tempo */}
          <Select.Popup finalFocus={() => byKeyboard.current} className="max-h-64 min-w-(--anchor-width) overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none">
            {all.map((time) => (
              <Select.Item key={time} value={time} className="flex min-h-8 cursor-pointer items-center rounded-lg px-3 tabular-nums outline-none data-highlighted:bg-accent data-selected:font-semibold">
                <Select.ItemText>{clock(time)}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
