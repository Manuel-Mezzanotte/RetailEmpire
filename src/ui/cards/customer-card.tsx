'use client'

import type { Id } from '@/shared/basics'
import type { CustomerPage } from '@/shared/pages/customer'
import { cards, format } from '@/text'
import { useLanguage, useTexts } from '../language'
import { Frame, useCardPage } from './frame'
import { GoodsLine } from './goods-line'

/** La scheda di un cliente (SC-65): nella fase 1 solo il suo inventario. Resta su di lui anche se si muove (SC-36), e si chiude quando esce dal lotto. */
export function CustomerCard({ of }: { readonly of: Id }) {
  const page = useCardPage<CustomerPage>({ page: 'customer', of }), { words } = useTexts(cards).customer
  return page && <Frame of={{ person: of }} name={words.name}><Inventory page={page} /></Frame>
}

/**
 * Che cosa ha preso un cliente, quanti pezzi e quanto spende: non si vede da nessun'altra parte (decisione 64). Un prodotto in più va in fondo,
 * quindi il nome che si sta per cliccare resta dov'è.
 */
export function Inventory({ page: { goods, total } }: { readonly page: CustomerPage }) {
  const { words } = useTexts(cards).customer, { fullMoney } = format[useLanguage()]
  return (
    <>
      <p className="pb-1 text-sm text-muted-foreground">{words.inventory}</p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {goods.map(({ product, units, cost }, index) => <GoodsLine key={index} product={product} units={units} cost={cost} />)}
        {goods.length === 0 && <li className="flex min-h-14 items-center px-3 text-muted-foreground">{words.nothing}</li>}
      </ul>
      <p className="flex items-baseline justify-between gap-3 px-3 pt-3 pb-1 font-semibold">
        <span>{words.total}</span>
        <span className="text-lg tabular-nums">{fullMoney(total)}</span>
      </p>
    </>
  )
}
