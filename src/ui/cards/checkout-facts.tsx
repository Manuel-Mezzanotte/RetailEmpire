'use client'

import type { ReactNode } from 'react'
import { PAPER_BAGS } from '@/catalog'
import type { CheckoutPage } from '@/shared/pages/checkout'
import type { FurniturePage } from '@/shared/pages/furniture'
import { cards, format } from '@/text'
import { ProductName } from '../game/names'
import { useLanguage, useTexts } from '../language'

/** Ciò che si legge di una cassa (SC-59): la fila, da quanto aspetta il primo, gli scontrini di oggi, e quante buste ha (ME-112). */
export function CheckoutFacts({ page }: { readonly page: CheckoutPage | FurniturePage }) {
  const { words } = useTexts(cards).checkout, { count, duration } = format[useLanguage()]
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-card">
      {page.page === 'checkout' && (
        <>
          <Fact name={words.line}>{count(page.waiting)}</Fact>
          <Fact name={words.first}>{page.waited === null ? '—' : duration(page.waited)}</Fact>
          <Fact name={words.receipts}>{count(page.receipts)}</Fact>
        </>
      )}
      {page.shelves.map(({ units, holds }, index) => <Fact key={index} name={<ProductName product={PAPER_BAGS}>{words.bags}</ProductName>}>{words.filled({ units, holds })}</Fact>)}
    </ul>
  )
}

function Fact({ name, children }: { readonly name: ReactNode; readonly children: string }) {
  return (
    <li className="flex min-h-10 items-center gap-3 px-3 py-1">
      <span className="min-w-0 flex-1">{name}</span>
      <span className="font-semibold tabular-nums">{children}</span>
    </li>
  )
}
