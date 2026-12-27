'use client'

import type { OrderPage } from '@/shared/pages/order'
import { format, tablet } from '@/text'
import { Prices } from '../../finance/prices'
import { usePage, useShop } from '../../game/shop'
import { useLanguage, useTexts } from '../../language'
import { useMemory, type Remembered } from '../../memory'
import { PageName } from '../../parts/back'
import { PageGuard } from '../../parts/page-guard'
import { Categories, CategoryButton } from '../categories'
import { isSearch } from '../search'
import { Cart } from './cart'
import { groupName } from './groups'
import { ProductGrid } from './product-grid'
import { ProductPage } from './product-page'
import { SentOrders } from './sent-orders'
import { Stockroom } from './stockroom'

/** «Prodotti»: la pagina scelta nella cornice. Ognuna ha la sua guardia: se una si rompe, le altre si aprono lo stesso (SC-193). */
export function ProductsSection() {
  const [{ page }] = useMemory(useShop().memory, 'products')
  if (typeof page === 'object') return <PageGuard key={page.of}><ProductPage product={page.of} /></PageGuard>
  if (page === 'prices') return <PageGuard key={page}><Prices /></PageGuard>
  return page === 'stockroom' || page === 'racks' ? <PageGuard key={page}><Stockroom inRacks={page === 'racks'} /></PageGuard> : <Order page={page} />
}

/** «Ordina» (SC-77): a sinistra i reparti e gli ordini inviati, a destra i prodotti in riquadri. «Guarda e paga» mette il carrello al loro posto (SC-78). */
function Order({ page }: { readonly page: 'order' | 'cart' | 'sent' }) {
  const shop = useShop(), [{ group, search }, keep] = useMemory(shop.memory, 'products'), language = useLanguage(), { buttons, words } = useTexts(tablet).products
  const { items = [], sent = 0 } = usePage<OrderPage>(shop, { page: 'order' }) ?? {}, groups = [...new Set(items.map((item) => item.group))], open = groups.find((id) => id === group) ?? groups.at(0)
  // come si chiama ciò che si sta guardando: chi salta altrove lo ritrova accanto al «‹»
  const list = open && !isSearch(search) ? groupName(open, language) : buttons.order
  // cambiare reparto non è lasciare «Ordina»: il «‹» resta. Dal carrello o dagli ordini inviati invece si va altrove, e non serve più
  const choose = (at: Partial<Remembered['products']>): void => (at.page === page ? keep(at) : shop.controls.go({ to: 'products', at }, null))
  return (
    <div className="flex h-full">
      <Categories label={words.groups} bottom={<CategoryButton chosen={page === 'sent'} count={sent > 0 ? format[language].count(sent) : undefined} onClick={() => choose({ page: 'sent' })}>{buttons.sent}</CategoryButton>}>
        {groups.map((id) => (
          <CategoryButton key={id} chosen={page === 'order' && !isSearch(search) && id === open} onClick={() => choose({ page: 'order', group: id, search: '', first: 0 })}>{groupName(id, language)}</CategoryButton>
        ))}
      </Categories>
      <div className="min-w-0 flex-1">
        <PageGuard key={page}>
          <PageName value={{ order: list, cart: words.cart, sent: buttons.sent }[page]}>
            {{ order: <ProductGrid items={items} group={open} />, cart: <Cart list={list} />, sent: <SentOrders /> }[page]}
          </PageName>
        </PageGuard>
      </div>
    </div>
  )
}
