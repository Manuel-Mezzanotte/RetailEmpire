// La schermata del negozio in /dev/ui/shop, per le prove che ci giocano: come si apre e si chiude, e che cosa si legge.
import assert from 'node:assert/strict'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { lettered } from './looking'

/**
 * Le pagine che alle regole vere mancano ancora: aprendo il negozio lo dicono nella console. Una prova con le regole vere accetta questo e
 * basta, e pretende di averlo sentito: appena una pagina arriva la prova cade, finché quel nome non si toglie da qui.
 */
const TO_COME: readonly string[] = []

/** Come `withPage`. Con le regole vere (`rules=real`) sa anche quali pagine non ci sono ancora. */
export async function withShopPage(address: string, run: (page: Page) => Promise<void>): Promise<void> {
  // le pagine rotte apposta lo dicono nella console, ed è giusto: lo sbaglio non si nasconde
  if (address.includes('show=broken')) return withPage(address, run, /non è l'id di una? (arredo|voce)|reading 'length'|walls is not iterable/)
  if (!address.includes('rules=real') || TO_COME.length === 0) return withPage(address, run)
  const missing = new RegExp(`pagine: «(${TO_COME.join('|')})» non c'è`), told = new Set<string>()
  await withPage(address, async (page) => {
    page.on('console', (message) => told.add(missing.exec(message.text())?.[1] ?? ''))
    await run(page)
    for (const name of TO_COME) assert.ok(told.has(name), `le regole vere hanno la pagina «${name}»: toglila da TO_COME, in tests/ui/shop-page.ts`)
  }, missing)
}

export const button = (page: Page, name: string | RegExp): Locator => page.getByRole('button', { name, exact: true })
export const tablet = (page: Page, section = 'Costruisci'): Locator => page.getByRole('dialog', { name: section })
/** Le scritte di una cosa, una riga per volta, con gli spazi normali. */
export const lines = async (thing: Locator): Promise<string[]> => (await thing.innerText()).replaceAll('\u00a0', ' ').split('\n').map((line) => line.trim()).filter(Boolean)
/** Aspetta di leggere un saldo nella barra in alto: dopo un acquisto cambia un attimo dopo. Lì i centesimi ci sono sempre: «900 €» vale «900,00 €». */
export const balance = (page: Page, wanted: string): Promise<void> => page.locator('header').first().getByText(wanted.replace(/^([^,]+?)(\s€)$/, '$1,00$2'), { exact: true }).waitFor({ timeout: 5_000 })
/** Il centro di una casella del lotto sulla mappa piatta: la prima inquadratura, in una finestra da 1280 × 720. La sala comincia alla casella 2, 2. */
export const cell = (col: number, row: number): { x: number; y: number } => ({ x: 241 + 42 * (col - 1.5), y: 123 + 42 * (row - 1.5) })
/** Le pagine aperte con il camion fermo allo scarico, e di quanto sta più a sinistra la mappa: la prima inquadratura comprende anche lui (AS-50). */
const withTruck = new WeakSet<Page>(), ASIDE = 43
/** Porta il puntatore su una casella, in due mosse come una mano: il negozio risponde a un puntatore che si muove. */
export async function point(page: Page, col: number, row: number): Promise<{ x: number; y: number }> {
  const { x: alone, y } = cell(col, row), x = withTruck.has(page) ? alone - ASIDE : alone
  await page.mouse.move(x + 6, y + 6)
  await page.mouse.move(x, y)
  return { x, y }
}
/** Apre «Costruisci» e prende in mano un arredo. */
export async function take(page: Page, name: string): Promise<void> {
  await button(page, 'Costruisci').click()
  const box = tablet(page).getByRole('listitem').filter({ has: page.getByRole('button', { name, exact: true }) })
  await box.getByRole('button', { name: 'Compra' }).click()
  await tablet(page).waitFor({ state: 'detached' })
}
export const status = (page: Page): Locator => page.getByTestId('status')

/** Il negozio in `/dev/ui/shop`, già aperto. `how`: le aggiunte all'indirizzo, come `show=full`; `media`: che cosa si è scelto sul computer. */
export const inShop = (run: (page: Page) => Promise<void>, how = '', media: Parameters<Page['emulateMedia']>[0] = {}): Promise<void> => withShopPage(`/dev/ui/shop${how && `?${how}`}`, async (page) => {
  await page.emulateMedia(media)
  if (how.includes('game=first-delivery')) withTruck.add(page)
  await open(page)
  await run(page)
})

export async function open(page: Page): Promise<void> {
  await button(page, 'Apri il negozio').click()
  await status(page).getByText('aperta', { exact: true }).waitFor()
  await lettered(page)
}
export async function close(page: Page): Promise<void> {
  // i comandi di questa pagina a negozio aperto stanno ritirati nel bordo sinistro
  await page.mouse.move(4, (page.viewportSize()?.height ?? 0) / 2)
  await button(page, 'Chiudi il negozio').click()
  await status(page).getByText('chiusa', { exact: true }).waitFor()
}
