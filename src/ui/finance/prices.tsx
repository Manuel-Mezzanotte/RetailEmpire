'use client'

import { nameOf } from '@/catalog'
import { margin } from '@/shared/money'
import type { PriceItem, PricesPage } from '@/shared/pages/prices'
import { finance, format } from '@/text'
import { Miniature } from '../game/miniature'
import { ProductName } from '../game/names'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { useMemory } from '../memory'
import { Back, PageName } from '../parts/back'
import { Table, type Column } from '../parts/table'
import { Advised, PriceField, usePricing } from './pricing'

/** «Prezzi» (SC-82): una riga per prodotto. Il prezzo si scrive lì, e il margine di un pezzo cambia mentre si scrive. */
export function Prices() {
  const shop = useShop(), { memory } = shop, page = usePage<PricesPage>(shop, { page: 'prices' }), language = useLanguage(), { words } = useTexts(finance).prices
  const pricing = usePricing(page?.items ?? []), { valid, shown, written, write, give } = pricing
  const [{ prices: sorting }, sort] = useMemory(memory, 'tables'), [{ price: found }, keep] = useMemory(memory, 'products'), { fullMoney } = format[language]
  if (!page) return null

  // si ordina con i prezzi che valgono: mentre si scrive le righe stanno ferme
  const columns: readonly Column<PriceItem>[] = [
    { id: 'product', title: words.product, order: ({ product }) => nameOf(product)[language], cell: ({ product }) => <span className="flex items-center gap-2.5 font-semibold"><Miniature model={product} className="size-8 rounded-lg" /><ProductName product={product} /></span> },
    { id: 'cost', title: words.cost, order: ({ cost }) => cost, cell: ({ cost }) => <span className="font-normal">{fullMoney(cost)}</span> },
    { id: 'advised', title: words.advised, order: ({ advised }) => advised, cell: (item) => <Advised item={item} pricing={pricing} /> },
    {
      id: 'price', title: words.price, order: ({ price }) => price, cell: (item) => (
        <PriceField
          product={item.product} price={valid(item)} written={written(item)} onWrite={(text) => write(item, text)} onGive={(price, place) => give(item, price, place)}
          found={found === item.product} onFound={() => keep({ price: null })}
        />
      ),
    },
    { id: 'margin', title: words.margin, order: ({ price, cost }) => margin(price, cost), cell: (item) => fullMoney(margin(shown(item), item.cost)) },
  ]
  return (
    <PageName value={words.title}>
      <div className="flex h-full flex-col gap-between p-around">
        <Back className="self-start" />
        <Table label={words.title} columns={columns} rows={page.items} idOf={({ product }) => product} sorting={sorting} onSort={(next) => sort({ prices: next })} point={memory.point('prices')} />
      </div>
    </PageName>
  )
}
