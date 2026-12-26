'use client'

import { nameOf } from '@/catalog'
import type { OrderPage } from '@/shared/pages/order'
import { format, tablet } from '@/text'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory } from '../../memory'
import { PageGuard } from '../../parts/page-guard'
import { Categories, CategoryButton } from '../categories'
import { isSearch } from '../search'
import { Cart } from './cart'
import { ProductGrid } from './product-grid'
import { SentOrders } from './sent-orders'
import { Stockroom } from './stockroom'

/** «Prodotti»: la pagina scelta nella cornice. Ognuna ha la sua guardia: se una si rompe, le altre si aprono lo stesso (SC-193). */
export function ProductsSection() {
  const [{ page }] = useMemory(useShop().memory, 'products')
  return page === 'stockroom' ? <PageGuard key={page}><Stockroom /></PageGuard> : <Order page={page} />
}

/** «Ordina» (SC-77): a sinistra i reparti e gli ordini inviati, a destra i prodotti in riquadri. «Guarda e paga» mette il carrello al loro posto (SC-78). */
function Order({ page }: { readonly page: 'order' | 'cart' | 'sent' }) {
  const shop = useShop(), [{ group, search }, keep] = useMemory(shop.memory, 'products'), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  const { items = [], sent = 0 } = usePage<OrderPage>(shop, { page: 'order' }) ?? {}, groups = [...new Set(items.map((item) => item.group))], open = groups.find((id) => id === group) ?? groups.at(0)
  const name = (id: string): string => (id === 'supplies' ? words.supplies : nameOf(id)[language])
  return (
    <div className="flex h-full">
      <Categories label={words.groups} bottom={<CategoryButton chosen={page === 'sent'} count={sent > 0 ? format[language].count(sent) : undefined} onClick={() => keep({ page: 'sent' })}>{buttons.sent}</CategoryButton>}>
        {groups.map((id) => (
          <CategoryButton key={id} chosen={page === 'order' && !isSearch(search) && id === open} onClick={() => keep({ page: 'order', group: id, search: '', first: 0 })}>{name(id)}</CategoryButton>
        ))}
      </Categories>
      <div className="min-w-0 flex-1">
        <PageGuard key={page}>{{ order: <ProductGrid items={items} group={open} />, cart: <Cart back={open ? name(open) : ''} />, sent: <SentOrders /> }[page]}</PageGuard>
      </div>
    </div>
  )
}
