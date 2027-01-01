'use client'

import { cn } from 'cn'
import { Package, Warehouse } from 'lucide-react'
import { nameOf } from '@/catalog'
import type { StockroomGoods, StockroomPage } from '@/shared/pages/stockroom'
import { format, tablet } from '@/text'
import { AddRack } from '../../game/add-rack'
import { Miniature } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Back, PageName } from '../../parts/back'
import { Empty } from '../../parts/empty'
import { RoomLeft } from '../../parts/room-left'
import { Segments } from '../../parts/segments'
import { TileButton } from '../../parts/tile'
import { Catalog } from '../grid'
import { Racks } from './racks'

/** «Magazzino» (SC-80): in alto quanto posto resta, sotto una tessera per prodotto con ciò che non è ancora in sala; o gli scaffali del retro, uno per uno (SC-81). */
export function Stockroom({ inRacks }: { readonly inRacks: boolean }) {
  const shop = useShop(), { controls, memory } = shop, page = usePage<StockroomPage>(shop, { page: 'stockroom' }), { buttons, words } = useTexts(tablet).products, [, keep] = useMemory(memory, 'products')
  if (!page) return null
  const { room: { free, space }, goods, racks } = page, showRacks = inRacks && racks.length > 0
  return (
    <PageName value={buttons.stockroom}>
      <div className="flex h-full flex-col gap-4 low:gap-3">
        <header className="flex shrink-0 items-center gap-4">
          <Back />
          {racks.length > 0 && (
            <Segments
              label={words.view} chosen={showRacks ? 'racks' : 'stockroom'} onChoose={(id) => keep({ page: id })}
              all={[{ id: 'stockroom', name: buttons.goods, icon: Package }, { id: 'racks', name: buttons.racks, icon: Warehouse }]}
            />
          )}
          <div className="ml-auto flex min-w-0 items-center gap-4">
            <RoomLeft room={page.room} />
            {/* senza uno scaffale, o quando si legge «Libero lo 0%» (SC-162) */}
            {(space === 0 || free * 100 < space) && <AddRack />}
          </div>
        </header>
        {showRacks ? <Racks racks={racks} /> : goods.length > 0
          ? <Catalog columns="wide" point={memory.point('stockroom')}>{goods.map((some) => <li key={some.product}><GoodsTile goods={some} /></li>)}</Catalog>
          : <Empty action={{ text: buttons.goOrder, onClick: () => controls.go({ to: 'products', at: { page: 'order' } }, buttons.stockroom) }}>{words.noGoods}</Empty>}
      </div>
    </PageName>
  )
}

/** Un prodotto e dov'è ciò che non è in sala. Premendola si apre la sua pagina (SC-84). */
function GoodsTile({ goods: { product, stockroom, dock, coming } }: { readonly goods: StockroomGoods }) {
  const { controls } = useShop(), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  return (
    <TileButton onClick={() => controls.go({ to: 'products', at: { page: { of: product } } }, buttons.stockroom)} className="grid h-37.5 w-full grid-cols-[104px_minmax(0,1fr)] gap-3.5 p-2.25 pb-2.75 middling:h-33 low:h-29">
      <Miniature model={product} className="h-full" />
      <span className="flex min-w-0 flex-col justify-between py-1 pr-1.5">
        <b className="strong truncate text-[21px] leading-tight">{nameOf(product)[language]}</b>
        <span className="flex justify-between gap-2"><Units of={stockroom} name={words.stock} /><Units of={dock} name={words.dock} /><Units of={coming} name={words.coming} /></span>
      </span>
    </TileButton>
  )
}
function Units({ of, name }: { readonly of: number; readonly name: string }) {
  return (
    <span className="min-w-0 leading-tight whitespace-nowrap">
      <span className={cn('block text-[28px] leading-none tabular-nums', of === 0 ? 'font-normal text-muted-foreground' : 'strong')}>{format[useLanguage()].count(of)}</span>
      <span className="font-normal text-muted-foreground">{name}</span>
    </span>
  )
}
