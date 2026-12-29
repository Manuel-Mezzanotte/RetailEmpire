'use client'

import { cn } from 'cn'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { ProductName } from '../../game/names'
import { useLanguage } from '../../language'

/** Da quante lettere un nome si scrive più stretto, come in `ShortName`. */
const LONG = 14

interface ShownNameProps {
  readonly product: CatalogId
  /** Quanta parte della tessera si clicca con lui: `after:absolute after:inset-0`. */
  readonly className?: string
}

/** Il nome di un prodotto nella sua tessera, su una riga sola. Si clicca come gli altri (SC-13), ma il filo sotto compare solo passandoci sopra: nelle tavole non c'è. */
export function ShownName({ product, className }: ShownNameProps) {
  const isLong = nameOf(product)[useLanguage()].length > LONG
  // il margine intorno si clicca e non si vede: nessun pulsante è più basso di 32 (SC-171)
  return <ProductName product={product} className={cn('strong -my-1.5 block min-h-8 min-w-8 truncate py-1.5 leading-[1.15] no-underline hover:underline', isLong && 'font-condensed', className)} />
}
