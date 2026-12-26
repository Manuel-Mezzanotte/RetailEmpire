'use client'

import { nameOf } from '@/catalog'
import type { StockroomGoods, StockroomPage } from '@/shared/pages/stockroom'
import { format, tablet } from '@/text'
import { Miniature } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Empty } from '../../parts/empty'
import { RoomLeft } from '../../parts/room-left'
import { Table, type Column } from '../../parts/table'

/** «Magazzino» (SC-80): in alto quanto posto resta, sotto una riga per prodotto con ciò che non è ancora in sala. */
export function Stockroom() {
  const shop = useShop(), { memory } = shop, page = usePage<StockroomPage>(shop, { page: 'stockroom' }), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  const [, keep] = useMemory(memory, 'products'), [{ stockroom }, sort] = useMemory(memory, 'tables')
  if (!page) return null
  const units = (id: 'stockroom' | 'dock' | 'coming', title: string): Column<StockroomGoods> =>
    ({ id, title, order: (row) => row[id], cell: (row) => <span className={row[id] === 0 ? 'font-normal text-muted-foreground' : undefined}>{format[language].count(row[id])}</span> })
  const columns: readonly Column<StockroomGoods>[] = [
    { id: 'product', title: words.product, order: ({ product }) => nameOf(product)[language], cell: ({ product }) => <span className="flex items-center gap-2.5 font-semibold"><Miniature model={product} className="size-8 rounded-lg" />{nameOf(product)[language]}</span> },
    units('stockroom', words.inStockroom), units('dock', words.atDock), units('coming', words.coming),
  ]
  return (
    <div className="flex h-full flex-col gap-between p-around">
      <RoomLeft room={page.room} />
      {page.goods.length > 0
        ? <Table label={buttons.stockroom} columns={columns} rows={page.goods} idOf={({ product }) => product} sorting={stockroom} onSort={(sorting) => sort({ stockroom: sorting })} point={memory.point('stockroom')} />
        : <Empty action={{ text: buttons.goOrder, onClick: () => keep({ page: 'order' }) }}>{words.noGoods}</Empty>}
    </div>
  )
}
