// Che cosa si legge nella scheda del camion quando lo scarico non basta (capitolo 8, SC-59). Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { TruckPage } from '@/shared/pages/truck'
import { TruckGoods } from '@/ui/cards/truck-card'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { PageName } from '@/ui/parts/back'

/** Le miniature qui non si disegnano: del negozio guardano solo i colori. */
const SHOP = { company: { main: 27, second: 24 } } as ShownShop
const read = (goods: TruckPage['goods']): string[][] => renderToStaticMarkup(<ShopContext value={SHOP}><PageName value="Camion"><TruckGoods goods={goods} /></PageName></ShopContext>)
  .split('<li').slice(1).map((line) => line.replace(/^[^>]*/, '').split(/<[^>]*>|>/).filter(Boolean))

test('SC-59 e ME-35: di ciò che porta il camion si leggono i colli e i pezzi, e quanti pezzi sono rimasti a bordo perché non c’è posto', () => {
  assert.deepEqual(read([{ product: 'spaghetti', units: 40, crates: 2, aboard: 0 }, { product: 'flour', units: 36, crates: 3, aboard: 24 }]), [
    ['Spaghetti', '2 colli', '40 pezzi'], ['Farina', '3 colli', '24 ancora a bordo', '36 pezzi'],
  ])
})
