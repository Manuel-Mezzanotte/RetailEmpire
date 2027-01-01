'use client'

import { finance, tablet } from '@/text'
import { useShop } from '../../game/shop'
import { useTexts } from '../../language'
import { useMemory } from '../../memory'
import { Tabs } from '../../parts/tabs'

/** Le pagine di «Prodotti» (SC-77). Il carrello e gli ordini inviati sono dentro «Ordina»; anche la pagina di un prodotto, da dove si può ordinare. */
export function ProductTabs() {
  const { controls, memory } = useShop(), [{ page }] = useMemory(memory, 'products'), { buttons, words } = useTexts(tablet).products, { prices } = useTexts(finance)
  return (
    <Tabs
      label={words.pages}
      all={[{ id: 'order', name: buttons.order }, { id: 'stockroom', name: buttons.stockroom }, { id: 'prices', name: prices.words.title }]}
      chosen={page === 'racks' ? 'stockroom' : page === 'stockroom' || page === 'prices' ? page : 'order'}
      onChoose={(id) => controls.go({ to: 'products', at: { page: id } }, null)}
    />
  )
}
