'use client'

import { nameOf } from '@/catalog'
import type { StockroomGoods, StockroomPage } from '@/shared/pages/stockroom'
import { format, tablet } from '@/text'
import { AddRack } from '../../game/add-rack'
import { Miniature } from '../../game/miniature'
import { ProductName } from '../../game/names'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Back, PageName } from '../../parts/back'
import { Empty } from '../../parts/empty'
import { RoomLeft } from '../../parts/room-left'
import { Segments } from '../../parts/segments'
import { Table, type Column } from '../../parts/table'
import { Racks } from './racks'

/** «Magazzino» (SC-80): in alto quanto posto resta, sotto una riga per prodotto con ciò che non è ancora in sala; o gli scaffali del retro, uno per uno (SC-81). */
export function Stockroom({ inRacks }: { readonly inRacks: boolean }) {
  const shop = useShop(), { controls, memory } = shop, page = usePage<StockroomPage>(shop, { page: 'stockroom' }), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  const [{ stockroom }, sort] = useMemory(memory, 'tables'), [, keep] = useMemory(memory, 'products')
  if (!page) return null
  const { room: { free, space }, goods, racks } = page, showRacks = inRacks && racks.length > 0
  const units = (id: 'stockroom' | 'dock' | 'coming', title: string): Column<StockroomGoods> =>
    ({ id, title, order: (row) => row[id], cell: (row) => <span className={row[id] === 0 ? 'font-normal text-muted-foreground' : undefined}>{format[language].count(row[id])}</span> })
  const columns: readonly Column<StockroomGoods>[] = [
    { id: 'product', title: buttons.goods, order: ({ product }) => nameOf(product)[language], cell: ({ product }) => <span className="flex items-center gap-2.5 font-semibold"><Miniature model={product} className="size-8 rounded-lg" /><ProductName product={product} /></span> },
    units('stockroom', words.inStockroom), units('dock', words.atDock), units('coming', words.coming),
  ]
  return (
    <PageName value={buttons.stockroom}>
      <div className="flex h-full flex-col gap-between p-around">
        <header className="flex shrink-0 items-center gap-4">
          <Back />
          {/* a sinistra: a destra, per qualche secondo, ci passa sopra la riga di un avviso */}
          {racks.length > 0 && (
            <Segments
              label={words.view} chosen={showRacks ? 'racks' : 'stockroom'} onChoose={(id) => keep({ page: id })}
              all={[{ id: 'stockroom', name: buttons.goods }, { id: 'racks', name: buttons.racks }]}
            />
          )}
          <RoomLeft room={page.room} />
          {/* senza uno scaffale, o quando si legge «Posto libero: 0%» (SC-162) */}
          {(space === 0 || free * 100 < space) && <AddRack tone="quiet" />}
        </header>
        {showRacks ? <Racks racks={racks} /> : goods.length > 0
          ? <Table label={buttons.stockroom} columns={columns} rows={goods} idOf={({ product }) => product} sorting={stockroom} onSort={(sorting) => sort({ stockroom: sorting })} point={memory.point('stockroom')} />
          : <Empty action={{ text: buttons.goOrder, onClick: () => controls.go({ to: 'products', at: { page: 'order' } }, buttons.stockroom) }}>{words.noGoods}</Empty>}
      </div>
    </PageName>
  )
}
