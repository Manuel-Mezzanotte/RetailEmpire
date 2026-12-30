'use client'

import { Check } from 'lucide-react'
import type { CSSProperties } from 'react'
import { COMPANY_TINTS, type CompanyTint, DARK_INK, TINTS } from '@/shared/tints'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Icon } from '../parts/icon'
import { PickOne } from './pick-one'

interface CompanyColorsProps {
  readonly label: string
  readonly chosen: CompanyTint
  /** Quello dell'altra riga: qui è spento (PA-21, SC-190). */
  readonly taken: CompanyTint
  readonly onPick: (tint: CompanyTint) => void
}
/** I sei colori fra cui si sceglie per il negozio, in una tessera: sopra si legge quale si sceglie, e il nome di quello scelto. `--grow` lo dà «Nuova partita». */
export function CompanyColors({ label, chosen, taken, onPick }: CompanyColorsProps) {
  const { words } = useTexts(entry).newGame
  return (
    <div className="tile grid gap-2 px-3.5 pt-2.5 pb-3.75 short:gap-1.25 short:px-2.75 short:pt-1.5 short:pb-2.5">
      <p aria-hidden className="flex items-baseline justify-between leading-tight"><span className="text-muted-foreground">{label}</span><b className="strong text-lg leading-tight">{words.colors[chosen]}</b></p>
      <PickOne
        label={label} chosen={chosen} onPick={onPick} className="grid grid-cols-6 gap-2.75" look="swatch h-[calc(32px+var(--grow)*.118)] low:rounded-[10px]"
        options={COMPANY_TINTS.map((tint) => ({
          value: tint, off: tint === taken, name: tint === taken ? words.taken({ color: words.colors[tint] }) : words.colors[tint],
          style: { '--tint': TINTS[tint].color, color: TINTS[tint].ink === 'white' ? '#fff' : DARK_INK } as CSSProperties,
        }))}
      >
        {({ value }) => value === chosen && <Icon of={Check} size={22} bold />}
      </PickOne>
    </div>
  )
}
