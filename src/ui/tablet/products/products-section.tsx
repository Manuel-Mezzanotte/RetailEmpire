'use client'

import { nameOf } from '@/catalog'
import type { OrderPage } from '@/shared/pages/order'
import { tablet } from '@/text'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { PageGuard } from '../../parts/page-guard'
import { Categories, CategoryButton } from '../categories'
import { isSearch } from '../search'
import { Cart } from './cart'
import { ProductGrid } from './product-grid'

/** «Ordina» (SC-77): a sinistra i reparti, a destra i prodotti in riquadri. «Guarda e paga» mette il carrello al posto dei riquadri (SC-78). */
export function ProductsSection() {
  const shop = useShop(), [{ page: place, group, search }, keep] = useMemory(shop.memory, 'products'), language = useLanguage(), { words } = useTexts(tablet).products
  const items = usePage<OrderPage>(shop, { page: 'order' })?.items ?? [], groups = [...new Set(items.map((item) => item.group))], open = groups.find((id) => id === group) ?? groups.at(0)
  const name = (id: string): string => (id === 'supplies' ? words.supplies : nameOf(id)[language])
  return (
    <div className="flex h-full">
      <Categories label={words.groups}>
        {groups.map((id) => (
          <CategoryButton key={id} chosen={place === 'order' && !isSearch(search) && id === open} onClick={() => keep({ page: 'order', group: id, search: '', first: 0 })}>{name(id)}</CategoryButton>
        ))}
      </Categories>
      <div className="min-w-0 flex-1">
        <PageGuard key={place}>
          {place === 'cart' ? <Cart back={open ? name(open) : ''} /> : <ProductGrid items={items} group={open} />}
        </PageGuard>
      </div>
    </div>
  )
}
