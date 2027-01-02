'use client'

import { cn } from 'cn'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { ProductName } from '../game/names'
import { useLanguage } from '../language'

/** Da quante lettere un nome si scrive più stretto: qui ha posto quanto mezza scheda, o un terzo. */
export const LONG = 12
/**
 * Il nome di un prodotto nella sua tessera, in grassetto: si clicca (SC-13) e si legge intero, se serve su due righe. Il pulsante è alto
 * almeno 32 (SC-171), ma la riga resta alta com'è scritta.
 */
export function FullName({ product, className }: { readonly product: CatalogId; readonly className?: string }) {
  const isLong = nameOf(product)[useLanguage()].length > LONG
  return <span className="block"><ProductName product={product} className={cn('strong -my-1.75 min-h-0 py-1.75', isLong && 'font-condensed tracking-[-0.02em]', className)} /></span>
}
