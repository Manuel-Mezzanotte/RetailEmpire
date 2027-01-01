// Che cosa si legge nella domanda di «Vendi» nei casi che le partite pronte non hanno (capitolo 8, SC-62). Senza browser: si legge l'HTML.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { SalePage } from '@/shared/pages/sale'
import { SaleChoices, SaleQuestion } from '@/ui/cards/sale-question'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { PageName } from '@/ui/parts/back'

const EMPTY: SalePage = { page: 'sale', at: 0, id: 71, model: 'wall-shelf-small', number: 2, value: 4_500, percent: 30, goods: [], withoutShelf: [], last: null, can: { sell: null } }
/** Le miniature qui non si disegnano: del negozio guardano solo i colori. */
const SHOP = { company: { main: 27, second: 24 } } as ShownShop
const html = (thing: ReactNode): string => renderToStaticMarkup(<ShopContext value={SHOP}><PageName value="Scaffale">{thing}</PageName></ShopContext>).replaceAll('\u00a0', ' ')
const words = (thing: ReactNode): string[] => html(thing).split(/<[^>]*>/).filter(Boolean)
const read = (page: Partial<SalePage>, paid?: number): string[] => words(<SaleQuestion page={{ ...EMPTY, ...page }} paid={paid} />)

test('SC-62: si legge quanto torna, in grande e con il «+», e quanto era costato; di ciò che c’era dall’inizio non torna niente', () => {
  // il 30% di 150 € sono 45 € (CO-70)
  assert.deepEqual(read({}, 15_000), ['Ti tornano', '+45,00 €', 'Pagato 150 €'])
  assert.deepEqual(read({ percent: 50, value: 25_000 }), ['Ti tornano', '+250,00 €'])
  assert.deepEqual(read({ percent: 0, value: 0 }), ['Non torna niente: c’era già.'])
  // la domanda non è scritta: chi legge ad alta voce la sente, e gli altri leggono il pulsante
  assert.match(html(<SaleQuestion page={EMPTY} />), /^<div role="group" aria-label="Vendere questo arredo\?"/)
})

test('SC-62: di ogni prodotto una tessera sola: quanti pezzi vanno in magazzino e quanti allo scarico (CO-72); chi resta senza un posto si legge anche se di pezzi non ne ha più', () => {
  const goods = (page: Partial<SalePage>): string[] => read(page).slice(2)
  assert.deepEqual(goods({ goods: [{ product: 'yogurt', stockroom: 34, dock: 6 }, { product: 'cream', stockroom: 0, dock: 20 }], withoutShelf: ['yogurt', 'butter'] }), [
    'Yogurt', '34 in magazzino', '6 allo scarico', 'resta senza un ripiano', 'Panna', '20 allo scarico', 'Burro', 'resta senza un ripiano',
  ])
  // un prodotto solo lo si vede andare dove va
  assert.deepEqual(goods({ goods: [{ product: 'penne', stockroom: 11, dock: 0 }] }), ['11 pezzi', 'vanno in magazzino'])
  assert.deepEqual(goods({ goods: [{ product: 'penne', stockroom: 0, dock: 1 }], withoutShelf: ['penne'] }), ['1 pezzo', 'va allo scarico', 'resta senza un ripiano'])
  // se va in due posti si leggono tutti e due
  assert.deepEqual(goods({ goods: [{ product: 'penne', stockroom: 7, dock: 4 }] }), ['Penne', '7 in magazzino', '4 allo scarico'])
  // in magazzino il posto di un prodotto è un modulo
  assert.deepEqual(goods({ model: 'storage-rack-small', withoutShelf: ['rice'] }), ['Riso', 'resta senza un modulo'])
})

test('SC-07: se mentre si legge non si può più, «Vendi per 45,00 €» si spegne e sotto si legge perché; «Annulla» resta', () => {
  const choices = (page: Partial<SalePage>): ReactNode => <SaleChoices page={{ ...EMPTY, ...page }} onCancel={() => undefined} />
  const off = html(choices({ can: { sell: { code: 'sell.lastCheckout' } } })), [, why] = /aria-describedby="([^"]+)"/.exec(off) ?? []
  assert.deepEqual(off.split(/<[^>]*>/).filter(Boolean), ['Annulla', 'Vendi per 45,00 €', 'Prima chiudi il negozio'])
  assert.match(off, /<button[^>]*aria-disabled="true"[^>]*>(?:(?!<\/button>).)*Vendi per 45,00 €/)
  assert.match(off, new RegExp(`id="${why}"[^>]*>Prima chiudi il negozio`))
  // quando si può non c'è niente da spiegare
  assert.deepEqual([words(choices({})), html(choices({})).includes('aria-disabled="true"')], [['Annulla', 'Vendi per 45,00 €'], false])
})
