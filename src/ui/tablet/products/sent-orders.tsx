'use client'

import { nameOf } from '@/catalog'
import type { Delivery, OrdersPage } from '@/shared/pages/orders'
import { tablet } from '@/text'
import { Miniature } from '../../game/miniature'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Back } from '../../parts/back'
import { Empty } from '../../parts/empty'
import { Table, type Column } from '../../parts/table'
import { Crates } from './crates'

/** «Ordini inviati» (SC-79): una riga per consegna, dalla prima che arriva. */
export function SentOrders() {
  const shop = useShop(), { controls, memory } = shop, page = usePage<OrdersPage>(shop, { page: 'orders' }), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  const [{ sent }, sort] = useMemory(memory, 'tables')
  if (!page) return null
  if (!page.deliveries.length) return <Empty action={{ text: buttons.goOrder, onClick: () => controls.go({ to: 'products', at: { page: 'order' } }, null) }}>{words.noOrders}</Empty>
  const columns: readonly Column<Delivery>[] = [
    { id: 'goods', title: words.goodsComing, order: ({ goods }) => nameOf(goods[0].product)[language], cell: ({ goods }) => <Goods goods={goods} /> },
    { id: 'arrives', title: words.arrival, order: ({ arrives }) => arrives, cell: ({ arrives }) => words.arrivesAt({ at: arrives, now: page.at }) },
    { id: 'left', title: words.left, order: ({ left }) => left, cell: ({ left }) => words.timeLeft({ left }) },
  ]
  return (
    <div className="flex h-full flex-col gap-between p-around">
      <Back className="self-start" />
      <Table label={buttons.sent} columns={columns} rows={page.deliveries} idOf={({ order }) => order} sorting={sent} onSort={(sorting) => sort({ sent: sorting })} point={memory.point('sent')} />
    </div>
  )
}

/** Che cosa c'è in una consegna: ogni prodotto con i suoi colli. */
function Goods({ goods }: Pick<Delivery, 'goods'>) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-1">
      {goods.map((some) => <li key={some.product} className="flex items-center gap-2"><Miniature model={some.product} className="size-8 rounded-lg" /><div><Crates {...some} /></div></li>)}
    </ul>
  )
}
