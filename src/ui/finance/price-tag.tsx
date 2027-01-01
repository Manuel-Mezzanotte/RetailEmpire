'use client'

import { Undo2 } from 'lucide-react'
import { useRef } from 'react'
import type { CatalogId } from '@/shared/basics'
import { margin } from '@/shared/money'
import type { PriceTag as Tag } from '@/shared/pages/prices'
import { format, tablet } from '@/text'
import { useLanguage, useTexts } from '../language'
import { Amount } from '../parts/amount'
import { Icon } from '../parts/icon'
import { Tile, TileButton } from '../parts/tile'
import { PriceField, usePricing, type Priced } from './pricing'

/** Nella pagina di un prodotto (SC-84): costo, consigliato, il prezzo e quanto se ne guadagna. Il prezzo si cambia qui come in «Prezzi». */
export function PriceTile({ product, tag }: { readonly product: CatalogId; readonly tag: Tag }) {
  const item: Priced = { product, ...tag }, pricing = usePricing([item]), box = useRef<HTMLDivElement>(null), { buttons, words } = useTexts(tablet).products, { fullMoney } = format[useLanguage()]
  const { cost, advised } = tag, earned = margin(pricing.shown(item), cost)
  return (
    <Tile className="shrink-0 px-4 pt-3.5 pb-4.5 low:px-3 low:pt-2.5 low:pb-3.5">
      <div ref={box} className="grid gap-3.25 low:gap-2">
        <p className="flex justify-between gap-3 whitespace-nowrap text-muted-foreground">
          <span>{words.cost} <b className="strong text-foreground tabular-nums">{fullMoney(cost)}</b></span>
          <span>{words.advised} <b className="strong text-foreground tabular-nums">{fullMoney(advised)}</b></span>
        </p>
        <div className="flex items-center justify-between gap-2">
          <PriceField size="large" product={product} price={pricing.valid(item)} written={pricing.written(item)} onWrite={(text) => pricing.write(item, text)} onGive={(price, place) => pricing.give(item, price, place)} />
          <p className="min-w-0 text-right leading-[1.1] whitespace-nowrap"><span className="text-muted-foreground">{earned < 0 ? words.lose : words.earn}</span><br /><Amount cents={earned} className="text-2xl leading-none tabular-nums low:text-xl low:leading-none" /></p>
        </div>
        {/* c'è sempre: se comparisse cambiando il prezzo, «−» e «+» scapperebbero da sotto il mouse */}
        <TileButton
          why={pricing.valid(item) === advised ? words.isAdvised : null} onClick={() => { if (box.current) pricing.give(item, advised, box.current.getBoundingClientRect()) }}
          className="flex h-10.5 items-center justify-center gap-2 rounded-[14px] [--thick:5px] low:h-9.5"
        >
          <Icon of={Undo2} size={19} /><span>{buttons.backTo({ advised })}</span>
        </TileButton>
      </div>
    </Tile>
  )
}
