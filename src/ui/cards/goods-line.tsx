'use client'

import type { ReactNode } from 'react'
import { nameOf } from '@/catalog'
import type { CatalogId } from '@/shared/basics'
import { cards } from '@/text'
import { Miniature } from '../game/miniature'
import { useLanguage, useTexts } from '../language'

/** Un prodotto e quanti pezzi, con la sua immagine: ciò che porta il camion, e ciò che si ha in mano. */
export function GoodsLine({ product, units, children }: { readonly product: CatalogId; readonly units: number; readonly children?: ReactNode }) {
  return (
    <li className="flex min-h-14 items-center gap-3 px-3 py-1.5">
      <Miniature model={product} className="size-11 shrink-0 bg-transparent" />
      <div className="min-w-0 flex-1">{nameOf(product)[useLanguage()]}{children}</div>
      <span className="font-semibold tabular-nums">{useTexts(cards).goods.words.units({ units })}</span>
    </li>
  )
}
