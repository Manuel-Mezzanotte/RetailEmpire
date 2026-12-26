'use client'

import { tablet } from '@/text'
import { useShop } from '../../game/shop'
import { useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Tabs } from '../../parts/tabs'

/** Le pagine di «Prodotti» (SC-77). Il carrello e gli ordini inviati sono dentro «Ordina». */
export function ProductTabs() {
  const [{ page }, keep] = useMemory(useShop().memory, 'products'), { buttons, words } = useTexts(tablet).products
  return (
    <Tabs
      label={words.pages}
      all={[{ id: 'order', name: buttons.order }, { id: 'stockroom', name: buttons.stockroom }]}
      chosen={page === 'stockroom' ? page : 'order'}
      onChoose={(id) => keep({ page: id })}
    />
  )
}
