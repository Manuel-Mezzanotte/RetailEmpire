// «Finanze» dentro il gioco, con le regole vere: il decimo giorno alle 10:30, dopo nove giorni di vendite (src/ready/tenth-day.ts). Che cosa si
// vende lo decidono i dadi dei clienti: qui non ci sono i numeri di quella partita, ma ciò che deve tornare con qualunque numero.
import type { Locator, Page } from 'playwright-core'
import { button, inShop, tablet as anySection } from '../shop-page'

export const TENTH_DAY = 'rules=real&game=tenth-day'
export const tablet = (page: Page): Locator => anySection(page, 'Finanze')
export const openFinance = async (page: Page): Promise<void> => {
  await button(page, 'Finanze').click()
  await tablet(page).waitFor()
}
/** Il gioco con «Finanze» appena aperta: la prima pagina è «Conto». `how`: un'altra partita, o le regole finte. */
export const inFinance = (run: (page: Page) => Promise<void>, how = TENTH_DAY): Promise<void> => inShop(async (page) => {
  await openFinance(page)
  await run(page)
}, how)
export const tab = (page: Page, name: 'Conto' | 'Registro'): Locator => tablet(page).getByRole('navigation', { name: 'Pagine' }).getByRole('button', { name, exact: true })

const plain = (text: string): string => text.replaceAll('\u00a0', ' ').replaceAll('\u2060', '')
/** «−1.250,00 €» in centesimi. */
export const cents = (written: string): number => Number(plain(written).replace(' €', '').replace('.', '').replace(',', '').replace('−', '-'))

/** Le righe del registro, dalla prima, senza i titoli: tutte insieme, perché sono centinaia. */
export const rows = async (page: Page): Promise<string[][]> => {
  await tablet(page).getByRole('row').nth(1).waitFor()
  return (await tablet(page).locator('tbody tr').evaluateAll((all) => all.map((row) => [...row.children].map((cell) => cell.textContent ?? '')))).map((row) => row.map(plain))
}
