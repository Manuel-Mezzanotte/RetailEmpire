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
  return <ProductName product={product} className={cn('strong my-0 block min-h-0 min-w-0 truncate leading-[1.15] no-underline hover:underline', isLong && 'font-condensed', className)} />
}
