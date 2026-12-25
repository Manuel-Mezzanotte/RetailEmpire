// La schermata del negozio in /dev/ui/shop, per le prove che ci giocano: come si apre e si chiude, e che cosa si legge.
import type { Locator, Page } from 'playwright-core'

export const button = (page: Page, name: string | RegExp): Locator => page.getByRole('button', { name, exact: true })
export const status = (page: Page): Locator => page.getByTestId('status')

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
