'use client'

import { cn } from 'cn'
import { Check, Minus } from 'lucide-react'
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
/** I sei colori fra cui si sceglie per il negozio. Il nome di quello scelto lo scrive accanto chi li mostra. Quanto sono grandi lo dice `--grow`. */
export function CompanyColors({ label, chosen, taken, onPick }: CompanyColorsProps) {
  const { words } = useTexts(entry).newGame
  return (
    <PickOne
      label={label} chosen={chosen} onPick={onPick} className="flex gap-2" look="size-[calc(20px+16*var(--grow))]"
      options={COMPANY_TINTS.map((tint) => ({ value: tint, off: tint === taken, name: tint === taken ? words.taken({ color: words.colors[tint] }) : words.colors[tint] }))}
    >
      {({ value, off }) => (
        <span className={cn('grid size-full place-items-center rounded-lg', off && 'opacity-30')} style={{ background: TINTS[value].color, color: TINTS[value].ink === 'white' ? '#fff' : DARK_INK }}>
          {value === chosen && <Icon of={Check} size={22} />}
          {off && <Icon of={Minus} size={22} />}
        </span>
      )}
    </PickOne>
  )
}
