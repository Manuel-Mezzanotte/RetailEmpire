'use client'

import { cn } from 'cn'
import { Check } from 'lucide-react'
import { useId } from 'react'
import { DARK_INK } from '@/shared/tints'
import { leaveAfterClick } from './button'
import { Icon } from './icon'

interface SwatchProps {
  /** Il colore, com'è in `TINTS`. */
  readonly color: string
  /** Se sopra ci si legge il bianco o lo scuro: `TINTS[…].ink`. */
  readonly ink: 'white' | 'dark'
  /** Come si chiama: un colore si legge anche, non si vede soltanto (AS-30). */
  readonly name: string
  readonly chosen?: boolean
  /** Perché non si può scegliere, «già scelto nell'altra riga»: è l'unico modo di spegnerlo (SC-10). Si legge fermandoci il mouse, dopo il nome. */
  readonly why?: string | null
  readonly onClick: () => void
  readonly className?: string
}

/** Un colore fra cui scegliere: «Dipingi», l'insegna, la nuova partita. Per i pulsanti a scelta del browser c'è la classe `swatch`, con `--tint`. */
export function Swatch({ color, ink, name, chosen = false, why, onClick, className }: SwatchProps) {
  const id = useId()
  return (
    <button
      type="button" title={why ? `${name}, ${why}` : name} aria-label={name} aria-pressed={chosen} aria-disabled={why ? true : undefined} aria-describedby={why ? id : undefined}
      className={cn('swatch h-10', className)}
      style={{ '--tint': color, color: ink === 'white' ? '#fff' : DARK_INK } as React.CSSProperties}
      onClick={(event) => {
        leaveAfterClick(event)
        if (!why) onClick()
      }}
    >
      {chosen && <Icon of={Check} size={22} bold />}
      {why && <span id={id} hidden>{why}</span>}
    </button>
  )
}
