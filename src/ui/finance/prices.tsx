'use client'

import { cn } from 'cn'
import { Undo2 } from 'lucide-react'
import { useRef } from 'react'
import { nameOf } from '@/catalog'
import { margin } from '@/shared/money'
import type { PricesPage } from '@/shared/pages/prices'
import { finance, format } from '@/text'
import { Miniature } from '../game/miniature'
import { ProductName } from '../game/names'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { useMemory } from '../memory'
import { Amount } from '../parts/amount'
import { Back, PageName } from '../parts/back'
import { Icon } from '../parts/icon'
import { TileButton } from '../parts/tile'
import { Catalog } from '../tablet/grid'
import { PriceField, usePricing, type Priced, type Pricing } from './pricing'

/** «Prezzi» (SC-82): una tessera per prodotto. Il prezzo si scrive lì, e quanto resta di un pezzo cambia mentre si scrive. */
export function Prices() {
  const shop = useShop(), { memory } = shop, page = usePage<PricesPage>(shop, { page: 'prices' }), { words } = useTexts(finance).prices
  const pricing = usePricing(page?.items ?? []), [{ price: found }, keep] = useMemory(memory, 'products')
  if (!page) return null
  return (
    <PageName value={words.title}>
      <div className="flex h-full flex-col gap-3">
        <div className="empty:hidden"><Back /></div>
        <Catalog columns="wide" point={memory.point('prices')}>
          {page.items.map((item) => <PriceTile key={item.product} item={item} pricing={pricing} found={found === item.product} onFound={() => keep({ price: null })} />)}
        </Catalog>
      </div>
    </PageName>
  )
}

interface PriceTileProps {
  readonly item: Priced
  readonly pricing: Pricing
  /** È quella in cui si è arrivati (SC-161). */
  readonly found: boolean
  readonly onFound: () => void
}
function PriceTile({ item, pricing: { valid, shown, written, write, give }, found, onFound }: PriceTileProps) {
  const tile = useRef<HTMLLIElement>(null), language = useLanguage(), { buttons, words } = useTexts(finance).prices, { fullMoney } = format[language]
  const { product, cost, advised } = item, name = nameOf(product)[language], left = margin(shown(item), cost)
  return (
    <li ref={tile} className="tile grid h-41 grid-cols-[92px_minmax(0,1fr)] gap-3.25 p-2.25 low:h-37">
      <Miniature model={product} tone={left < 0 ? 'loss' : 'plain'} className="h-full" />
      <div className="grid min-w-0 content-between py-0.5 pr-1 pb-1.5 leading-[1.15]">
        <div className="flex h-8.5 items-center justify-between gap-2 whitespace-nowrap">
          <ProductName product={product} className={cn('strong text-[21px]', name.length > 14 && 'font-condensed')} />
          {valid(item) !== advised && (
            <TileButton
              label={words.toAdvised({ product })} title={buttons.advised} className="grid h-8.5 w-10 shrink-0 place-items-center rounded-[11px] [--thick:4px]"
              onClick={() => { if (tile.current) give(item, advised, tile.current.getBoundingClientRect()) }}
            >
              <Icon of={Undo2} />
            </TileButton>
          )}
        </div>
        <dl className="flex justify-between gap-2 whitespace-nowrap text-muted-foreground">
          {([[words.cost, cost], [words.advised, advised]] as const).map(([of, amount]) => <div key={of} className="flex gap-1"><dt>{of}</dt><dd className="strong text-foreground tabular-nums">{fullMoney(amount)}</dd></div>)}
        </dl>
        <div className="flex items-center justify-between gap-1.75">
          <PriceField product={product} price={valid(item)} written={written(item)} onWrite={(text) => write(item, text)} onGive={(price, place) => give(item, price, place)} found={found} onFound={onFound} />
          <span className="text-right leading-[1.1] whitespace-nowrap text-muted-foreground">{left < 0 ? words.lose : words.gain}<Amount cents={left} className="block text-[21px]" /></span>
        </div>
      </div>
    </li>
  )
}
