'use client'

import type { ReactNode } from 'react'
import type { CatalogId, Cents } from '@/shared/basics'
import { cards, format } from '@/text'
import { Miniature } from '../game/miniature'
import { ProductName } from '../game/names'
import { useLanguage, useTexts } from '../language'

interface GoodsLineProps {
  readonly product: CatalogId
  readonly units: number
  /** Quanto costano tutti insieme: va a destra, e i pezzi scendono sotto il nome. */
  readonly cost?: Cents
  readonly children?: ReactNode
}
/** Un prodotto e quanti pezzi, con la sua immagine: ciò che porta il camion, e ciò che ha in mano chi gioca, o con sé un cliente. */
export function GoodsLine({ product, units, cost, children }: GoodsLineProps) {
  const { fullMoney } = format[useLanguage()], pieces = useTexts(cards).goods.words.units({ units })
  return (
    <li className="flex min-h-14 items-center gap-3 px-3 py-1.5">
      <Miniature model={product} className="size-11 shrink-0 bg-transparent" />
      <div className="min-w-0 flex-1"><ProductName product={product} />{cost !== undefined && <span className="block text-sm text-muted-foreground">{pieces}</span>}{children}</div>
      <span className="font-semibold tabular-nums">{cost === undefined ? pieces : fullMoney(cost)}</span>
    </li>
  )
}
