// La schermata del negozio in ognuno dei suoi stati, per le prove che valgono ovunque: le misure, i nomi, i colori, le icone.
import type { Locator, Page } from 'playwright-core'
import { resize, settled, whereStill } from './looking'
import { button, inShop, point } from './shop-page'

export const SMALLEST = { width: 1152, height: 620 }, USUAL = { width: 1280, height: 720 }
export const notice = (page: Page): Locator => page.getByRole('alertdialog', { name: 'Risoluzione troppo bassa per giocare.' })
export const card = (page: Page): Locator => page.locator('section[aria-labelledby]')
/** Il tablet in una lingua o nell'altra. */
export const anyTablet = (page: Page): Locator => page.getByRole('dialog', { name: /^(Costruisci|Build|Prodotti|Products)$/ })

/** Un frigorifero a due porte: ha la scheda più lunga. */
export async function openFridge(page: Page): Promise<void> {
  const { x, y } = await point(page, 8, 2)
  await page.locator('.pointer-events-none.absolute.w-max').getByText(/(a due porte|Double-door fridge) 1/).waitFor()
  await page.mouse.click(x, y)
  await card(page).getByRole('list').waitFor()
}

/** Tutto ciò che si può vedere adesso, uno stato alla volta, nella finestra più piccola. Si comincia da quella solita, a negozio chiuso. */
export async function inEveryState(lookAt: (page: Page, state: string) => Promise<void>, english = false): Promise<void> {
  const look = async (page: Page, state: string): Promise<void> => {
    await settled(page)
    await lookAt(page, state)
  }
  const speak = async (page: Page): Promise<void> => {
    if (!english) return
    await page.mouse.move(4, USUAL.height / 2)
    await button(page, 'English').click()
    await page.mouse.move(600, 300)
  }
  const openTablet = async (page: Page, key = '1'): Promise<void> => {
    await page.keyboard.press(key)
    await anyTablet(page).getByRole('listitem').nth(7).waitFor()
    await whereStill(anyTablet(page))
  }
  /** Mette nel carrello un collo dei primi prodotti che si vedono, e lo apre. */
  const fillCart = async (page: Page, products: number): Promise<void> => {
    for (let at = 0; at < products; at++) await anyTablet(page).getByRole('listitem').nth(at).getByRole('button', { name: /^\+1/ }).click()
    await button(page, /^(Guarda e paga|Review and pay)$/).click()
    await button(page, /^(Paga|Pay) /).waitFor()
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
    await page.keyboard.press('n')
    await card(page).getByRole('listitem').waitFor()
    await look(page, 'gli avvisi')
    await openTablet(page)
    await look(page, 'gli arredi')
    await button(page, /^(Strutture|Structure)$/).click()
    await look(page, 'i pezzi di muro')
    await anyTablet(page).getByRole('listitem').nth(3).getByRole('button').click()
    const pieces = page.getByRole('list', { name: /^(I pezzi di muro|Wall pieces)$/ }).getByRole('button')
    await pieces.nth(4).waitFor()
    // sulla facciata, a sinistra dell'ingresso; il secondo copre il primo
    for (const at of [3, 1]) {
      await pieces.nth(at).click()
      await page.mouse.move(300, 440)
      await page.mouse.move(304, 444)
      await page.mouse.click(304, 444)
    }
    await look(page, 'la barra dei muri')
    // il tablet si riapre dov'era: in «Strutture»
    await page.keyboard.press('1')
    await anyTablet(page).getByRole('listitem').nth(5).getByRole('button').click()
    await button(page, /^(Pavimenti|Floors)$/).click()
    await look(page, 'il pennello')
    await page.mouse.click(304, 300)
    await look(page, 'il pennello, dopo un clic')
    await page.keyboard.press('1')
    await button(page, /^(Tutto|All)$/).click()
    await anyTablet(page).getByRole('listitem').nth(7).waitFor()
    await whereStill(anyTablet(page))
    await openItem(page)
    await look(page, 'la pagina di un arredo')
    await page.keyboard.press('Enter')
    await button(page, /Annulla|Cancel/).waitFor()
    await page.mouse.move(600, 300)
    await page.locator('.pointer-events-none.absolute.w-max').waitFor()
    await look(page, 'la posa')
    await openTablet(page, '2')
    await look(page, 'i prodotti')
    // dal nome di un prodotto alla sua pagina, e da lì a uno dei suoi arredi: in alto c'è il «‹»
    await anyTablet(page).getByRole('listitem').first().getByRole('button').first().click()
    const its = anyTablet(page).getByRole('listitem').last()
    await its.waitFor()
    await look(page, 'la pagina di un prodotto')
    await its.getByRole('button').click()
    await card(page).getByRole('list').first().waitFor()
    await look(page, 'una scheda aperta da un’altra pagina')
    for (const place of ['Spaghetti', /^(Indietro|Back to): (Dispensa|Pantry)$/]) await page.getByRole('button', { name: place }).first().click()
    await fillCart(page, 3)
    await look(page, 'il carrello')
    await button(page, /^(Paga|Pay) /).click()
    await anyTablet(page).getByRole('table').waitFor()
    await look(page, 'gli ordini inviati')
    await button(page, /^(Magazzino|Stockroom)$/).click()
    await anyTablet(page).getByRole('cell').first().waitFor()
    await look(page, 'il magazzino')
    await button(page, /^(Scaffali|Racks)$/).click()
    await button(page, /^(Assegna prodotto|Assign product)$/).waitFor()
    await look(page, 'gli scaffali del retro')
    await button(page, /^(Assegna prodotto|Assign product)$/).click()
    await anyTablet(page).getByRole('group', { name: /^(Assegna prodotto|Assign product)$/ }).waitFor()
    await look(page, 'un modulo da assegnare')
    // l'apertura: la settimana e il salto con una consegna in viaggio, un giorno, l'elenco delle ore, e il riepilogo.
    // Il primo Esc lascia il prodotto da scegliere, il secondo chiude il tablet
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await button(page, /^(Aperto|Open)$/).click()
    await button(page, /^(Chiudi ora|Close now)$/).click()
    await page.getByText(/^(Intanto arriva|Meanwhile)/).waitFor()
    await look(page, 'l’apertura')
    await button(page, /^(Domenica|Sunday)/).click()
    await button(page, /^(Aggiungi una fascia|Add a time slot)$/).click()
    await look(page, 'gli orari di un giorno')
    await page.getByRole('combobox').first().click()
    await page.getByRole('option').first().waitFor()
    await look(page, 'le ore di una fascia')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await button(page, /^(Salta (?:a|alle)|Skip to) /).click()
    await card(page).getByRole('list').first().waitFor()
    await look(page, 'il riepilogo di un salto')
    await page.keyboard.press('Escape')
    await resize(page, { width: 1100, height: 600 })
    await notice(page).or(page.getByRole('alertdialog')).waitFor()
    await look(page, 'l’avviso della finestra piccola')
  })
  // l'esempio pieno ha avvisi di ogni genere, letti e da leggere, e uno è appena arrivato
  await inShop(async (page) => {
    await speak(page)
    await resize(page, SMALLEST)
    await page.locator('[role=status] > div').waitFor()
    await look(page, 'la riga di un avviso')
    await page.getByRole('list', { name: /^(I lavori in lista|Jobs in the list)$/ }).getByRole('listitem').nth(1).hover()
    await look(page, 'la lista dei lavori')
    await page.mouse.move(600, 300)
    await page.keyboard.press('n')
    await card(page).getByRole('listitem').nth(4).waitFor()
    await look(page, 'tanti avvisi')
  }, 'show=full')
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
    // di posto ci sono sei colli, e otto prodotti non ci stanno: si legge anche l'ordine più piccolo
    await openTablet(page, '2')
    await fillCart(page, 8)
    await button(page, /^(Tieni solo questi|Keep only these)$/).waitFor()
    await look(page, 'il carrello che non si può pagare')
  }, 'rules=real&game=first-furniture')
}
