// La schermata del negozio in /dev/ui/shop, per le prove che ci giocano: come si apre e si chiude, e che cosa si legge.
import assert from 'node:assert/strict'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'

/**
 * Le pagine che alle regole vere mancano ancora: aprendo il negozio lo dicono nella console. Una prova con le regole vere accetta questo e
 * basta, e pretende di averlo sentito: appena una pagina arriva la prova cade, finché quel nome non si toglie da qui.
 */
const TO_COME: readonly string[] = ['bar']

/** Come `withPage`. Con le regole vere (`rules=real`) sa anche quali pagine non ci sono ancora. */
export async function withShopPage(address: string, run: (page: Page) => Promise<void>): Promise<void> {
  if (!address.includes('rules=real') || TO_COME.length === 0) return withPage(address, run)
  const missing = new RegExp(`pagine: «(${TO_COME.join('|')})» non c'è`), told = new Set<string>()
  await withPage(address, async (page) => {
    page.on('console', (message) => told.add(missing.exec(message.text())?.[1] ?? ''))
    await run(page)
    for (const name of TO_COME) assert.ok(told.has(name), `le regole vere hanno la pagina «${name}»: toglila da TO_COME, in tests/ui/shop-page.ts`)
  }, missing)
}

export const button = (page: Page, name: string | RegExp): Locator => page.getByRole('button', { name, exact: true })
export const status = (page: Page): Locator => page.getByTestId('status')

/** Il negozio in `/dev/ui/shop`, già aperto. `how`: le aggiunte all'indirizzo, come `show=full`; `media`: che cosa si è scelto sul computer. */
export const inShop = (run: (page: Page) => Promise<void>, how = '', media: Parameters<Page['emulateMedia']>[0] = {}): Promise<void> => withShopPage(`/dev/ui/shop${how && `?${how}`}`, async (page) => {
  await page.emulateMedia(media)
  await open(page)
  await run(page)
})

export async function open(page: Page): Promise<void> {
  await button(page, 'Apri il negozio').click()
  await status(page).getByText('aperta', { exact: true }).waitFor()
}
export async function close(page: Page): Promise<void> {
  // i comandi di questa pagina a negozio aperto stanno ritirati nel bordo sinistro
  await page.mouse.move(4, (page.viewportSize()?.height ?? 0) / 2)
  await button(page, 'Chiudi il negozio').click()
  await status(page).getByText('chiusa', { exact: true }).waitFor()
}
