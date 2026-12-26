// La schermata del negozio in ognuno dei suoi stati, per le prove che valgono ovunque: le misure, i nomi, i colori, le icone.
import type { Locator, Page } from 'playwright-core'
import { resize, whereStill } from './looking'
import { button, inShop, point } from './shop-page'

export const SMALLEST = { width: 1152, height: 620 }, USUAL = { width: 1280, height: 720 }
export const notice = (page: Page): Locator => page.getByRole('alertdialog', { name: 'Risoluzione troppo bassa per giocare.' })
export const card = (page: Page): Locator => page.locator('section[aria-labelledby]')
/** Il tablet in una lingua o nell'altra. */
export const anyTablet = (page: Page): Locator => page.getByRole('dialog', { name: /^(Costruisci|Build)$/ })

/** Un frigorifero a due porte: ha la scheda più lunga. */
export async function openFridge(page: Page): Promise<void> {
  const { x, y } = await point(page, 8, 2)
  await page.locator('.pointer-events-none.absolute.w-max').getByText(/(a due porte|Double-door fridge) 1/).waitFor()
  await page.mouse.click(x, y)
  await card(page).getByRole('list').waitFor()
}

/** Tutto ciò che si può vedere adesso, uno stato alla volta, nella finestra più piccola. Si comincia da quella solita, a negozio chiuso. */
export async function inEveryState(look: (page: Page, state: string) => Promise<void>, english = false): Promise<void> {
  const speak = async (page: Page): Promise<void> => {
    if (!english) return
    await page.mouse.move(4, USUAL.height / 2)
    await button(page, 'English').click()
    await page.mouse.move(600, 300)
  }
  const openTablet = async (page: Page): Promise<void> => {
    await page.keyboard.press('1')
    await anyTablet(page).getByRole('listitem').nth(7).waitFor()
    await whereStill(anyTablet(page))
  }
  const openItem = async (page: Page): Promise<void> => {
    await anyTablet(page).getByRole('listitem').nth(6).getByRole('button').first().click()
    await anyTablet(page).locator('footer').waitFor()
  }
  await inShop(async (page) => {
    await speak(page)
    await openFridge(page)
    await resize(page, SMALLEST)
    await look(page, 'una scheda')
    await page.keyboard.press('Escape')
    await look(page, 'il negozio')
    await openTablet(page)
    await look(page, 'gli arredi')
    await openItem(page)
    await look(page, 'la pagina di un arredo')
    await page.keyboard.press('Enter')
    await button(page, /Annulla|Cancel/).waitFor()
    await page.mouse.move(600, 300)
    await page.locator('.pointer-events-none.absolute.w-max').waitFor()
    await look(page, 'la posa')
    await resize(page, { width: 1100, height: 600 })
    await notice(page).or(page.getByRole('alertdialog')).waitFor()
    await look(page, 'l’avviso della finestra piccola')
  })
  // con 100 € non si può comprare niente: al posto di ogni «Compra» c'è quanto manca. E c'è un pacco da montare
  await inShop(async (page) => {
    await speak(page)
    const { x, y } = await point(page, 2, 2)
    await page.mouse.click(x, y)
    await button(page, /^(Monta|Assemble)$/).waitFor()
    await resize(page, SMALLEST)
    await look(page, 'la scheda di un pacco')
    await page.keyboard.press('Enter')
    await button(page, /^(Monta|Assemble)$/).waitFor({ state: 'detached' })
    await look(page, 'la scheda di un pacco che si sta montando')
    await openTablet(page)
    await look(page, 'gli arredi, senza soldi')
    await openItem(page)
    await look(page, 'la pagina di un arredo, senza soldi')
  }, 'rules=real&game=first-furniture')
}
