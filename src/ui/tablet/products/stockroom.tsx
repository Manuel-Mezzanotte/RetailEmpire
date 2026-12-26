'use client'

import { nameOf } from '@/catalog'
import type { SpaceLeft, StockroomGoods, StockroomPage } from '@/shared/pages/stockroom'
import { format, tablet } from '@/text'
import { Miniature } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Empty } from '../../parts/empty'
import { Info } from '../../parts/info'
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

/** Quanto posto resta nei moduli. Nella barra, la parte piena è la merce. */
function RoomLeft({ room: { free, space } }: { readonly room: SpaceLeft }) {
  const { info, words } = useTexts(tablet).products
  if (space === 0) return <p className="flex min-h-9 shrink-0 items-center">{words.noRacks}</p>
  return (
    <div className="flex min-h-9 shrink-0 items-center gap-3">
      <span aria-hidden className="h-2 w-56 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${100 - (free * 100) / space}%` }} /></span>
      <p className="font-semibold">{words.roomLeft({ free, space })}</p>
      <Info about={words.room}>{info.room}</Info>
    </div>
  )
}
