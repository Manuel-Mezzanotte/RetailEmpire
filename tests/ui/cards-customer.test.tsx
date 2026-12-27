// L'inventario di un cliente (capitolo 8, SC-65) nei casi che nella partita con la fila non ci sono. Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CustomerPage } from '@/shared/pages/customer'
import { Inventory } from '@/ui/cards/customer-card'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { PageName } from '@/ui/parts/back'

/** Le miniature qui non si disegnano: del negozio guardano solo i colori. */
const SHOP = { company: { main: 27, second: 24 } } as ShownShop
const read = (page: Pick<CustomerPage, 'goods' | 'total'>): string[] => renderToStaticMarkup(<ShopContext value={SHOP}><PageName value="Cliente"><Inventory page={{ page: 'customer', at: 0, id: 61, ...page }} /></PageName></ShopContext>)
  .replaceAll('\u00a0', ' ').split(/<[^>]*>/).filter(Boolean)

test('SC-65: di chi non ha preso niente si legge anche quello, e la spesa è zero', () => {
  assert.deepEqual(read({ goods: [], total: 0 }), ['Inventario', 'Non ha preso niente.', 'Spesa finora', '0,00 €'])
})

test('SC-65: di ogni prodotto si leggono i pezzi e quanto costano tutti insieme, nell’ordine in cui li ha presi', () => {
  assert.deepEqual(read({ goods: [{ product: 'spaghetti', units: 3, cost: 420 }, { product: 'butter', units: 1, cost: 230 }], total: 650 }), [
    'Inventario', 'Spaghetti', '3 pezzi', '4,20 €', 'Burro', '1 pezzo', '2,30 €', 'Spesa finora', '6,50 €',
  ])
})
