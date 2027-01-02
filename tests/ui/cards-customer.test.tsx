// La scheda di un cliente (capitolo 8, SC-65) nei momenti che in una partita pronta non ci sono tutti. Senza browser: si legge l'HTML che ne esce.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CustomerPage, Visit } from '@/shared/pages/customer'
import { MOMENTS, PAGES } from '@/stand-in/rules'
import { Inventory } from '@/ui/cards/customer-card'
import { VisitCard } from '@/ui/cards/visit-card'
import { ShopContext, type ShownShop } from '@/ui/game/shop'
import { PageName } from '@/ui/parts/back'

/** Le miniature qui non si disegnano: del negozio guardano solo i colori. */
const SHOP = { company: { main: 27, second: 24 } } as ShownShop
const html = (what: ReactNode): string => renderToStaticMarkup(<ShopContext value={SHOP}><PageName value="Cliente">{what}</PageName></ShopContext>)
const read = (what: ReactNode): string[] => html(what).replaceAll('\u00a0', ' ').split(/<[^>]*>/).filter(Boolean)
const inventory = (page: Pick<CustomerPage, 'goods' | 'total'>): string[] => read(<Inventory page={{ look: 15, ...page }} />)
const card = (page: CustomerPage, changed: Partial<Visit> = {}): ReactNode => <VisitCard page={page} visit={{ ...page.visit ?? assert.fail('la pagina d’esempio non ha la visita'), ...changed }} />

test('SC-65: di chi è entrato prima della fase 2 si legge solo l’inventario: a mani vuote anche quello, e la spesa è zero', () => {
  assert.deepEqual(inventory({ goods: [], total: 0 }), ['Spesa finora', '0,00 €', 'Non ha preso niente.'])
  assert.deepEqual(inventory({ goods: [{ product: 'spaghetti', units: 3, cost: 420 }, { product: 'butter', units: 1, cost: 230 }], total: 650 }), [
    'Spesa finora', '6,50 €', '3', 'Spaghetti', '4,20 €', '1', 'Burro', '2,30 €',
  ])
})

test('SC-65, CL-129: di chi è in fila si legge chi è, che cosa fa, i tre numeri e la lista, con in cima ciò che è andato male', () => {
  assert.deepEqual(read(card(MOMENTS.inLine)), [
    'Anna Ferri', 'Lavoratrice, 4 visite', 'Ha finito la spesa.', 'In fila da 16 minuti', '«Questa fila non finisce più.»', 'Nel cestino', '14,90 €', 'Trovati', '4 su 6', 'Ha con sé', '38 €',
    '1', 'Burro', 'manca', '1', 'Pasta fresca', 'troppo cara', '2', 'Latte senza lattosio', 'un simile', '1', 'Riso', '3,00 €', '1', 'Uova', '3,30 €', '4', 'Yogurt', '4,40 €',
  ])
})

test('SC-65, CL-129: l’articolo che sta cercando si legge una volta sola, e ciò che non ci sta viene per ultimo', () => {
  const { full } = PAGES.customer, all = read(card(full))
  assert.deepEqual([all.filter((line) => line === 'Latte fresco').length, all[all.indexOf('Latte fresco') - 1]], [1, 'Cerca'])
  const list = [{ product: 'salt', units: 1, went: 'noRoom', cost: null }, { product: 'rice', units: 1, went: 'taken', cost: 220 }, { product: 'eggs', units: 1, went: 'missing', cost: null }] as const
  assert.deepEqual(read(card(full, { list, doing: { is: 'toCheckout', full: true } })).slice(-9), ['1', 'Uova', 'mancano', '1', 'Riso', '2,20 €', '1', 'Sale', 'non ci sta'])
})

test('SC-65, CL-63: di un articolo preso solo in parte si legge «1 su 8», con i soldi dei pezzi presi; di uno preso tutto resta il numero', () => {
  const list = [{ product: 'lemon-lime-soda', units: 8, took: 1, went: 'taken', cost: 130 }, { product: 'rice', units: 2, went: 'taken', cost: 440 }, { product: 'fresh-milk', units: 3, took: 2, went: 'similar', cost: 320 }] as const
  assert.deepEqual(read(card(PAGES.customer.full, { list, doing: { is: 'toCheckout', full: false } })).slice(-9), ['2 su 3', 'Latte fresco', 'un simile', '1 su 8', 'Gassosa', '1,30 €', '2', 'Riso', '4,40 €'])
})

test('SC-65: accanto al nome si vedono tutti quelli che sono venuti insieme, fino a quattro; di più, i primi quattro, e nessuno sta dove sta un altro', () => {
  const { full } = PAGES.customer, drawn = (companions: number): string[] => {
    const group = html(card({ ...full, person: undefined }, { companions })).split('data-picture')[1]
    return [...group.matchAll(/class="([^"]*)"[^>]*customer-/g)].map(([, classes]) => /left-\S+/.exec(classes)?.[0] ?? assert.fail(classes))
  }
  assert.deepEqual([0, 1, 2, 3, 4, 7].map((companions) => drawn(companions).length), [1, 2, 3, 4, 4, 4])
  for (const companions of [0, 1, 2, 3, 7]) assert.equal(new Set(drawn(companions)).size, drawn(companions).length)
})

test('SC-65, CL-68: chi ha finito legge «non preso» sotto ciò che non ha cercato, dopo ciò che ha preso, e mai «da prendere»', () => {
  const list = [{ product: 'salt', units: 1, went: 'noRoom', cost: null }, { product: 'eggs', units: 1, went: 'notTaken', cost: null }, { product: 'rice', units: 1, went: 'taken', cost: 220 }] as const
  assert.deepEqual(read(card(PAGES.customer.full, { list, doing: { is: 'leaving', why: null } })).slice(-9), ['1', 'Riso', '2,20 €', '1', 'Uova', 'non prese', '1', 'Sale', 'non ci sta'])
})

test('formati.md, 6: soddisfazione, pazienza e pensieri che le regole non contano ancora non si vedono, nemmeno vuoti', () => {
  const { full } = PAGES.customer, bars = (page: ReactNode): number => html(page).split('role="meter"').length - 1
  assert.equal(bars(card(full)), 2)
  const bare = card(full, { satisfaction: null, patience: null, thoughts: [] })
  assert.deepEqual([bars(bare), read(bare).some((line) => line.startsWith('«'))], [0, false])
})
