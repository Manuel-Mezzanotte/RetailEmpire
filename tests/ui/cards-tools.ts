// Ciò che serve a tutte le prove delle schede (capitolo 8): le partite in cui si guardano, e come se ne apre una.
import type { Locator, Page } from 'playwright-core'
import { lines, point } from './shop-page'
import { card } from './states'

/** Il negozio di CO-E7, pieno: 26 arredi con la loro merce. */
export const FULL = 'rules=real&game=full-plan'
/** Alle 08:58 del primo giorno: tre pacchi da montare, una cassa che arriva fra due minuti, uno scaffale fra un'ora. */
export const FIRST = 'rules=real&game=first-furniture'
/** Il primo frigo, con tre ripiani di latte, uno scaffale senza un prodotto e una cassa sola. Nel retro non c'è ancora niente. */
export const FRIDGE = 'rules=real&game=first-fridge'
/** Alle 09:30: una cassa ancora senza buste, e allo scarico un collo di riso e uno di buste. Nel retro c'è posto per tutti e due. */
export const BAGS = 'rules=real&game=first-bags'
/** Alle 08:34: il negozio è aperto, tre clienti in fila e nessuno alla cassa, che ha 100 buste; altre 100 sono nel retro. */
export const LINE = 'rules=real&game=first-line'
/** Alle 11:00: quattro colli allo scarico, tre scaffali vuoti nel retro, e un camion che sta entrando. */
export const DELIVERY = 'rules=real&game=first-delivery'

/** «Che cosa ci metti?»: l'elenco dei prodotti, che ha preso il posto della scheda (SC-61). */
export const list = (page: Page): Locator => card(page).getByRole('group', { name: 'Che cosa ci metti?', exact: true })

/** Clicca una casella, e dice che cosa si legge nella scheda di ciò che c'è sopra. */
export async function openCard(page: Page, name: string, col: number, row: number): Promise<string[]> {
  const { x, y } = await point(page, col, row)
  await page.mouse.click(x, y)
  await page.getByRole('region', { name, exact: true }).waitFor()
  return lines(card(page))
}
