'use client'

import { cn } from 'cn'
import type { ReactNode } from 'react'
import type { Cents } from '@/shared/basics'
import { format } from '@/text'
import { useLanguage } from '../language'

interface AmountProps {
  readonly cents: Cents
  /** Vendite mancate: viola, senza segno. Non sono soldi usciti. */
  readonly missed?: boolean
  readonly className?: string
}

/** Soldi che entrano o che escono: verde con «+», rosso con «−» (AS-28, AS-30). Zero non ha né segno né colore. Un prezzo non è un `Amount`. */
export function Amount({ cents, missed = false, className }: AmountProps) {
  const { income, fullMoney } = format[useLanguage()]
  return <b className={cn('strong tracking-tight whitespace-nowrap', missed ? 'text-missed' : cents > 0 ? 'text-gain' : cents < 0 && 'text-loss', className)}>{cents > 0 && !missed ? income(cents) : fullMoney(cents)}</b>
}

/** L'etichetta gialla con il prezzo a cui si vende. In una casella dove si scrive basta la classe `price-tag`. */
export function PriceTag({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
  return <span className={cn('price-tag', className)}>{children}</span>
}

/** Un numero o due parole in un'etichetta gialla piatta: «20 pezzi» su un prodotto che è nel carrello, «1» accanto a «Ordini inviati». */
export function Badge({ children, className }: { readonly children: ReactNode; readonly className?: string }) {
  return <span className={cn('badge', className)}>{children}</span>
}
