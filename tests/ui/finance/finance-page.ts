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

/** Senza gli spazi che non vanno a capo. */
export const plain = (text: string): string => text.replaceAll('\u00a0', ' ').replaceAll('\u2060', '')
/** «−1.250,00 €» in centesimi, anche dentro a «resta 1.250,00 €». */
export const cents = (written: string): number => Number((/[+−]?[\d.]+,\d\d(?= €)/.exec(plain(written))?.[0] ?? 'non è un importo').replaceAll('.', '').replace(',', '').replace('−', '-'))
export const sum = (all: readonly number[]): number => all.reduce((whole, one) => whole + one, 0)

/** Un movimento come si legge: gli scontrini vicini sono uno solo, finché non lo si apre. */
export interface Row {
  /** Il titolo sotto cui sta: «Oggi, mercoledì», «Martedì», e per i giorni più vecchi «Martedì · giorno 2». */
  readonly day: string
  readonly name: string
  readonly note: string
  readonly hour: string
  readonly amount: string
  /** «resta 87,20 €», o niente. */
  readonly left: string
  /** Gli scontrini che si leggono aprendolo: l'ora, quanto e il saldo dopo. Niente, se non ce ne sono. */
  readonly inside: readonly (readonly string[])[]
}
/** I movimenti del registro, dal primo, tutti insieme: sono decine. Quelli con altri dentro si aprono, si leggono e si richiudono. */
export async function rows(page: Page): Promise<Row[]> {
  const closed = tablet(page).locator('li > button[aria-expanded=false]'), days = tablet(page).locator('section[aria-label]')
  await days.first().waitFor()
  await tablet(page).evaluate((all) => { for (const one of all.querySelectorAll<HTMLElement>('li > button[aria-expanded=false]')) one.click() })
  await closed.first().waitFor({ state: 'detached' })
  const read = await days.evaluateAll((all) => all.flatMap((day) => [...day.querySelectorAll(':scope > ul > li')].map((row) => {
    const [, what, hour, amount, left] = [...row.children[0].children]
    return {
      day: day.getAttribute('aria-label') ?? '', name: what.children[0].textContent ?? '', note: what.children[1]?.textContent ?? '', hour: hour.textContent ?? '', amount: amount.textContent ?? '', left: left.textContent ?? '',
      inside: [...row.querySelectorAll('ol > li')].map((one) => [...one.children].map(({ textContent }) => textContent ?? '')),
    }
  })))
  await tablet(page).evaluate((all) => { for (const one of all.querySelectorAll<HTMLElement>('li > button[aria-expanded=true]')) one.click() })
  return read.map((row) => ({ ...row, day: plain(row.day), name: plain(row.name), note: plain(row.note), amount: plain(row.amount), left: plain(row.left), inside: row.inside.map((one) => one.map(plain)) }))
}
/** Le entrate, le uscite e la differenza in alto. */
export const totals = async (page: Page): Promise<string[]> => (await tablet(page).locator('dl').first().locator('dd').allInnerTexts()).map(plain)
