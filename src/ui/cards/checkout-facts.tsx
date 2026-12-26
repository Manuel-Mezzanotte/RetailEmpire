'use client'

import { PAPER_BAGS } from '@/catalog'
import type { FurniturePage } from '@/shared/pages/furniture'
import { cards } from '@/text'
import { ProductName } from '../game/names'
import { useTexts } from '../language'

/** Ciò che si legge di una cassa (SC-59). Per ora le sue buste (ME-112): chi serve, la fila e gli scontrini arrivano con «Servi». */
export function CheckoutFacts({ page: { shelves } }: { readonly page: Pick<FurniturePage, 'shelves'> }) {
  const { words } = useTexts(cards).checkout
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {shelves.map(({ units, holds }, index) => (
        <li key={index} className="flex min-h-10 items-center gap-3 px-3 py-1">
          <span className="min-w-0 flex-1"><ProductName product={PAPER_BAGS}>{words.bags}</ProductName></span>
          <span className="font-semibold tabular-nums">{words.filled({ units, holds })}</span>
        </li>
      ))}
    </ul>
  )
}
