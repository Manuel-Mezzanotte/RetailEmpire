'use client'

import { cn } from 'cn'
import { format } from '@/text'
import { useLanguage } from '../language'
import { Badge } from './amount'

/** Quante decisioni aspettano dietro un pulsante (SC-33). Se non ne aspetta nessuna il numero non c'è. */
export interface Waiting {
  readonly count: number
  /** Che cosa sono: «3 prodotti da riordinare». Si legge fermandoci il mouse. */
  readonly words: string
}

/** Il numero, sul suo pulsante. Le parole le mette il pulsante, nel suo `title`: chi legge ad alta voce le sente dopo il nome. */
export function WaitingCount({ of, className }: { readonly of: Waiting; readonly className?: string }) {
  return <span aria-hidden className={cn('flex', className)}><Badge className="min-w-6 py-0.5 text-center text-base leading-5 tabular-nums in-aria-[current=page]:bg-white">{format[useLanguage()].count(of.count)}</Badge></span>
}
