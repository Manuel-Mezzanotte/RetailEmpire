'use client'

import { UserRound } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { cn } from 'cn'
import type { Reason } from '@/shared/reasons'
import { sayReason } from '@/text'
import { useLanguage } from '../language'
import { Icon } from '../parts/icon'
import { Room } from './room'

interface ButtonRowProps {
  readonly why: Reason | null
  /** I motivi che qui si possono leggere: il loro posto c'è anche quando i pulsanti sono accesi, così la scheda non si muove. */
  readonly could: readonly Reason[]
  /** Uno o due pulsanti. `reason` è il nome della riga sotto: lo prende quello che si può spegnere. */
  readonly children: (reason: string) => ReactNode
}
/** Uno o due pulsanti e, sotto, perché uno è spento (SC-10): l'altro è sempre acceso. */
export function ButtonRow({ why, could, children }: ButtonRowProps) {
  const id = useId(), language = useLanguage(), say = (reason: Reason): string => (reason.code === 'impossible' ? '' : sayReason(reason, language))
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex flex-wrap gap-2">{children(id)}</div>
      {could.length > 0 && <p id={id} className="text-sm text-muted-foreground"><Room sentences={could.map(say)}>{why && say(why)}</Room></p>}
    </div>
  )
}

/** Qualcuno ci sta già pensando: la riga che lo dice prende il posto del pulsante, ed è alta come lui (SC-57). */
export function OnIt({ children, isSmall = false }: { readonly children: string; readonly isSmall?: boolean }) {
  return (
    <p className={cn('flex items-center gap-2 border border-transparent', isSmall ? 'min-h-8 py-0.5' : 'min-h-9 py-1.5')}>
      <span className="text-primary"><Icon of={UserRound} /></span>{children}
    </p>
  )
}
