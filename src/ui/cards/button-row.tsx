'use client'

import { UserRound } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { cn } from 'cn'
import type { Reason } from '@/shared/reasons'
import { sayReason, type SpokenReason } from '@/text'
import { useLanguage } from '../language'
import { BareButton, type ButtonProps } from '../parts/button'
import { Icon } from '../parts/icon'
import { Linked } from './linked'
import { Room } from './room'

interface ButtonRowProps {
  readonly why: Reason | null
  /** I motivi che qui si possono leggere: il loro posto c'è anche quando i pulsanti sono accesi, così la scheda non si muove. */
  readonly could: readonly SpokenReason[]
  /** Uno o due pulsanti. `reason` è il nome della riga sotto: lo prende quello che si può spegnere. */
  readonly children: (reason: string) => ReactNode
}
/** Uno o due pulsanti e, sotto, perché uno è spento (SC-10): l'altro è sempre acceso. */
export function ButtonRow({ why, could, children }: ButtonRowProps) {
  const id = useId(), language = useLanguage(), now = isWritten(why) ? [why] : []
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex flex-wrap gap-2">{children(id)}</div>
      {could.length > 0 && <div id={id} className="text-sm text-muted-foreground"><Room sentences={[...now, ...could].map((reason) => sayReason(reason, language))}><Why>{why}</Why></Room></div>}
    </div>
  )
}

/** «In lista» si legge sul pulsante, al posto del suo nome (SC-58); con `impossible` il pulsante non c'è (SC-54). */
const isWritten = (why: Reason | null): why is SpokenReason => !!why && why.code !== 'impossible' && why.code !== 'work.listed'

/** Perché un pulsante è spento. Il nome di un prodotto porta alla sua pagina, dove lo si ordina (SC-E2). */
export function Why({ children: why }: { readonly children: Reason | null }) {
  const language = useLanguage()
  if (!isWritten(why)) return null
  return <Linked product={'product' in why ? why.product : null} furniture={'furniture' in why ? why.furniture : undefined}>{sayReason(why, language)}</Linked>
}

interface RowButtonProps extends Pick<ButtonProps, 'tone' | 'size' | 'className'> {
  readonly children: string
  /** Perché non si può, com'è scritto nella pagina. Con `impossible` il pulsante non c'è (SC-54). */
  readonly can: Reason | null
  /** Il nome della riga in cui si legge. */
  readonly reason: string
  readonly onClick: () => void
}
/** Un pulsante di una fila che non dà un comando: apre qualcos'altro. */
export function RowButton({ can, reason, children, ...button }: RowButtonProps) {
  return can?.code === 'impossible' ? null : <BareButton {...button} off={!!can} reason={can ? reason : undefined}>{children}</BareButton>
}

/** Qualcuno ci sta già pensando: la riga che lo dice prende il posto del pulsante, ed è alta come lui (SC-57). */
export function OnIt({ children, isSmall = false }: { readonly children: string; readonly isSmall?: boolean }) {
  return (
    <p className={cn('flex items-center gap-2 border border-transparent', isSmall ? 'min-h-8 py-0.5' : 'min-h-9 py-1.5')}>
      <span className="text-primary"><Icon of={UserRound} /></span>{children}
    </p>
  )
}
