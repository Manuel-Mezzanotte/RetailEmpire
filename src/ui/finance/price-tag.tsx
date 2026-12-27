'use client'

import type { ReactNode } from 'react'
import type { CatalogId } from '@/shared/basics'
import { margin } from '@/shared/money'
import type { PriceTag as Tag } from '@/shared/pages/prices'
import { finance, format } from '@/text'
import { useLanguage, useTexts } from '../language'
import { Advised, PriceField, usePricing, type Priced } from './pricing'

/** Nella pagina di un prodotto (SC-84): prezzo, costo, consigliato e margine di un pezzo. Il prezzo si cambia qui come in «Prezzi». */
export function PriceTag({ product, tag }: { readonly product: CatalogId; readonly tag: Tag }) {
  const item: Priced = { product, ...tag }, pricing = usePricing([item]), { words } = useTexts(finance).prices, { fullMoney } = format[useLanguage()]
  return (
    <dl className="shrink-0 rounded-2xl border border-border bg-card px-4 py-2">
      <Line name={words.price}><PriceField product={product} price={pricing.valid(item)} written={pricing.written(item)} onWrite={(text) => pricing.write(item, text)} onGive={(price, place) => pricing.give(item, price, place)} /></Line>
      <Line name={words.cost}>{fullMoney(tag.cost)}</Line>
      <Line name={words.advised}><Advised item={item} pricing={pricing} /></Line>
      <Line name={words.margin}><span className="font-semibold">{fullMoney(margin(pricing.shown(item), tag.cost))}</span></Line>
    </dl>
  )
}
function Line({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 border-b border-border last:border-0">
      <dt>{name}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  )
}
