// «Prodotti» nel tablet, per le prove che ci lavorano: come si trovano le tessere di «Ordina», il carrello e lo scontrino.
import type { Locator, Page } from 'playwright-core'
import { whereStill } from './looking'
import { button, inShop, lines, tablet as anySection } from './shop-page'

export const tablet = (page: Page): Locator => anySection(page, 'Prodotti')

/** Le pagine nella testata, «Ordina», «Magazzino» e «Prezzi»; e i reparti di «Ordina», sotto. */
export const pages = (page: Page): Locator => tablet(page).getByRole('navigation', { name: 'Pagine' })
export const departments = (page: Page): Locator => tablet(page).getByRole('navigation', { name: 'Reparti' })
/** «Ordini inviati», accanto alla ricerca: c'è solo mentre si sceglie che cosa ordinare. */
export const sent = (page: Page): Locator => tablet(page).getByRole('button', { name: /^Ordini inviati/ })
export const choose = (page: Page, department: string): Promise<void> => departments(page).getByRole('button', { name: department, exact: true }).click()

/** Le tessere del catalogo. In mezzo ci sono anche i titoli dei reparti, che di pulsanti non ne hanno. */
export const tiles = (page: Page): Locator => tablet(page).getByRole('listitem').filter({ has: page.getByRole('button') })
export const tile = (page: Page, name: string): Locator => tiles(page).filter({ has: button(page, name) })
/** I nomi dei prodotti del catalogo, nell'ordine in cui si leggono. */
export const names = async (page: Page): Promise<string[]> => Promise.all((await tiles(page).all()).map((one) => one.getByRole('button').first().innerText()))
/** «Aggiungi», sulla tessera di chi non è ancora nel carrello. Senza il nome sono tutti, nell'ordine del catalogo. */
export const addButton = (page: Page, name = '.+'): Locator => tablet(page).getByRole('button', { name: new RegExp(`^Aggiungi ${name}$`) })
/** Un collo in più: il primo lo mette «Aggiungi», gli altri il «+». */
export const add = (page: Page, name: string): Promise<void> => tile(page, name).getByRole('button', { name: new RegExp(`^(Aggiungi|Un collo in più:) ${name}$`) }).click()

/** «+ Ordina», accanto al nome nella pagina di un prodotto. In alto si chiama così anche la pagina. */
export const orderIt = (page: Page): Locator => tablet(page).locator('header').filter({ has: page.getByRole('heading', { level: 2 }) }).getByRole('button', { name: 'Ordina', exact: true })

export const review = (page: Page): Promise<void> => tablet(page).getByRole('button', { name: 'Guarda e paga' }).click()
export const pay = (page: Page, sum: string): Locator => tablet(page).getByRole('button', { name: `Paga ${sum}`, exact: true })
/** Ciò che c'è nel carrello, una tessera per volta: nome, costo, colli, pezzi. */
export const inCart = async (page: Page): Promise<string[][]> => Promise.all((await tiles(page).filter({ has: page.getByRole('button', { name: /^Un collo in più/ }) }).all()).map(lines))
/** Lo scontrino dell'ordine, una riga per volta. */
export const receipt = (page: Page): Promise<string[]> => lines(tablet(page).getByRole('region', { name: 'Scontrino dell’ordine' }))

/** Il negozio aperto su «Prodotti › Ordina». `how`: le aggiunte all'indirizzo. */
export const inOrder = (run: (page: Page) => Promise<void>, how = ''): Promise<void> => inShop(async (page) => {
  await button(page, 'Prodotti').click()
  await whereStill(tablet(page))
  await tiles(page).first().waitFor()
  await run(page)
}, how)
