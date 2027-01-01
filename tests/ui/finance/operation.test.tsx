// Le caselle del Conto senza browser (capitolo 8, SC-86): il segno davanti, i colori, e di che giorno sono i soldi. Com'è la pagina intera lo
// guarda account.game.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Cents } from '@/shared/basics'
import type { AccountRow } from '@/shared/pages/account'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { Operation } from '@/ui/finance/operation'

const ROWS = ['income', 'goods', 'building', 'transport', 'total'] as const
/** I segni, le cifre con la loro voce, e il colore di ognuna. */
function read(amounts: readonly Cents[], today: boolean): { readonly signs: readonly string[]; readonly says: readonly string[]; readonly colors: readonly string[] } {
  const rows: AccountRow[] = ROWS.map((row, i) => ({ row, amount: amounts[i] })), shop = { company: { main: 27, second: 24 } } as ShownShop
  const html = renderToStaticMarkup(<ShopContext value={shop}><Operation page={{ rows, today, day: 34 }} /></ShopContext>)
  return {
    signs: [...html.matchAll(/role="img" aria-label="([^"]*)"/g)].map(([, sign]) => sign),
    says: [...html.matchAll(/<b [^>]*>([^<]*)<\/b><span [^>]*>([^<]*)<\/span>/g)].map(([, amount, name]) => `${name} ${amount.replaceAll('\u00a0', ' ')}`),
    colors: [...html.matchAll(/data-money="([^"]*)"/g)].map(([, color]) => color),
  }
}

test('SO-34, SC-86: vendendo più arredi di quanti se ne comprano «Costruzioni» è verde, con il «+» e con un «+» davanti; a zero una casella non ha colore', () => {
  assert.deepEqual(read([72_80, -42_00, -150_00, -8_00, -127_20], true), {
    signs: ['meno', 'meno', 'meno', 'uguale'], colors: ['gain', 'loss', 'loss', 'loss', 'loss'],
    says: ['Incassi +72,80 €', 'Merce comprata −42,00 €', 'Costruzioni −150,00 €', 'Trasporto −8,00 €', 'Soldi di oggi −127,20 €'],
  })
  assert.deepEqual(read([72_80, 0, 45_00, 0, 117_80], false), {
    signs: ['meno', 'più', 'meno', 'uguale'], colors: ['gain', 'gain', 'gain'],
    says: ['Incassi +72,80 €', 'Merce comprata 0,00 €', 'Costruzioni +45,00 €', 'Trasporto 0,00 €', 'Soldi di sabato +117,80 €'],
  })
})
