'use client'

import { tablet } from '@/text'
import { Prices } from '../../finance/prices'
import { useShop } from '../../game/shop'
import { useTexts } from '../../language'
import { useMemory } from '../../memory'
import { PageName } from '../../parts/back'
import { PageGuard } from '../../parts/page-guard'
import { Cart } from './cart'
import { Order } from './order'
import { ProductPage } from './product-page'
import { Stockroom } from './stockroom'

/** «Prodotti»: la pagina scelta nella cornice. Ognuna ha la sua guardia: se una si rompe, le altre si aprono lo stesso (SC-193). */
export function ProductsSection() {
  const [{ page }] = useMemory(useShop().memory, 'products'), { cart } = useTexts(tablet).products.words
  if (typeof page === 'object') return <PageGuard key={page.of}><ProductPage product={page.of} /></PageGuard>
  switch (page) {
    // «Ordina» e gli ordini inviati hanno in comune i tasti in alto: la guardia sta sotto di loro
    case 'order': case 'sent': return <Order page={page} />
    case 'cart': return <PageGuard key={page}><PageName value={cart}><Cart /></PageName></PageGuard>
    case 'prices': return <PageGuard key={page}><Prices /></PageGuard>
    default: return <PageGuard key={page}><Stockroom inRacks={page === 'racks'} /></PageGuard>
  }
}
