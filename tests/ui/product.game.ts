// Saltare da una pagina all'altra e tornare indietro (capitolo 8, SC-04, SC-13, SC-162), e la pagina di un prodotto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, whereStill } from './looking'
import { button, inShop, lines, tablet as anySection } from './shop-page'
import { card, SMALLEST } from './states'

const tablet = (page: Page): Locator => anySection(page, 'Prodotti')
const inProducts = (run: (page: Page) => Promise<void>, how = ''): Promise<void> => inShop(async (page) => {
  await page.keyboard.press('2')
  await whereStill(tablet(page))
  await run(page)
}, how)
const goTo = (page: Page, name: 'Ordina' | 'Magazzino'): Promise<void> => tablet(page).getByRole('navigation', { name: 'Pagine' }).getByRole('button', { name }).click()
const choose = (page: Page, group: string): Promise<void> => tablet(page).getByRole('navigation', { name: 'Reparti' }).getByRole('button', { name: group, exact: true }).click()
/** Il «‹», dovunque sia: nel tablet o in una scheda. */
const back = (page: Page): Locator => page.getByRole('button', { name: /^Indietro: / })
/** Una parte della pagina di un prodotto, riga per riga: quando compare è già tutta scritta. */
async function part(page: Page, name: string): Promise<string[]> {
  const box = tablet(page).getByRole('region', { name })
  await box.locator('dt, li, p').first().waitFor()
  return lines(box)
}
const isProduct = (page: Page, name: string): Promise<void> => tablet(page).getByRole('heading', { level: 2, name, exact: true }).waitFor()

test('SC-84: la pagina di un prodotto: dov’è la merce, con l’ora di ciò che arriva, quanti se ne sono venduti oggi e negli ultimi sette giorni, e i suoi ripiani con i pezzi e il posto', async () => {
  await inProducts(async (page) => {
    await choose(page, 'Banco frigo')
    await button(page, 'Latte fresco').click()
    await isProduct(page, 'Latte fresco')
    assert.deepEqual(await part(page, 'Dov’è la merce'), ['Dov’è la merce', 'In viaggio', '24', '24 arrivano alle 10:40', 'Allo scarico', '0', 'In magazzino', '8', 'Esposti', '10', 'Venduti oggi', '6', 'Venduti negli ultimi sette giorni', '31', 'Ordina'])
    assert.deepEqual(await part(page, 'I suoi ripiani'), [
      'I suoi ripiani', 'Frigorifero a due porte 1', 'primo ripiano a sinistra', '8/8', 'Frigorifero a due porte 1', 'secondo ripiano a sinistra', '2/8',
      'Frigorifero a due porte 1', 'terzo ripiano a sinistra', '0/8', 'Rifornisci tutti',
    ])
  }, 'show=full')
  // mai comprato: niente da nessuna parte, e niente da rifornire
  await inProducts(async (page) => {
    await button(page, 'Pagina dopo').click()
    await button(page, 'Polenta').click()
    assert.deepEqual(await part(page, 'I suoi ripiani'), ['I suoi ripiani', 'Non ha un ripiano in sala.'])
    assert.deepEqual((await part(page, 'Dov’è la merce')).slice(0, 5), ['Dov’è la merce', 'In viaggio', '0', 'Allo scarico', '0'])
  }, 'show=empty')
})

test('la pagina di un prodotto: «Ordina» ne mette nel carrello un collo, una volta sola, e «Rifornisci tutti» lo porta ai suoi ripiani', async () => {
  await inProducts(async (page) => {
    await button(page, 'Spaghetti').click()
    await part(page, 'Dov’è la merce')
    // Invio è come «Ordina» (SC-165)
    await page.keyboard.press('Enter')
    await tablet(page).getByRole('button', { name: 'Paga 22,00 €' }).waitFor()
    await back(page).click()
    await tablet(page).getByRole('region', { name: 'Dov’è la merce' }).getByRole('button', { name: 'Ordina' }).click()
    await tablet(page).getByRole('button', { name: 'Paga 22,00 €' }).waitFor()
    assert.equal(await back(page).innerText(), 'Spaghetti')
    // chi sceglie un reparto dal carrello è andato altrove da sé: in alto non c'è più niente a cui tornare
    await choose(page, 'Banco frigo')
    await button(page, 'Yogurt').waitFor()
    assert.equal(await back(page).count(), 0)
    // le buste di carta sono alle casse, e non si vendono (ME-111)
    await choose(page, 'Materiali')
    await button(page, 'Buste di carta').click()
    assert.deepEqual(await part(page, 'Le casse'), ['Le casse', 'Cassa 1', '340/500', 'Cassa 2', '500/500', 'Rifornisci tutti', 'Buste di carta: non c’è niente da portare'])
    assert.deepEqual((await part(page, 'Dov’è la merce')).slice(-3), ['Alle casse', '840', 'Ordina'])
    await back(page).click()
    await choose(page, 'Dispensa')
    await button(page, 'Spaghetti').click()
    await button(page, 'Rifornisci tutti').click()
    // finché non li porta nessuno, dei pezzi in mano non si parla (ME-10)
    assert.equal(await tablet(page).getByText('In mano').count(), 0)
    await page.keyboard.press('Space')
    await tablet(page).getByText('In mano').waitFor({ timeout: 60_000 })
  })
})

test('SC-04: ogni nome di prodotto apre la sua pagina, e lì il nome di un arredo porta nel negozio; con «‹» si rifà la strada, e la tabella è allo stesso punto', async () => {
  await inProducts(async (page) => {
    // un ordine grande: il magazzino non sta più in una pagina
    for (const [group, products] of [['Dispensa', 8], ['Banco frigo', 5]] as const) {
      await choose(page, group)
      for (const box of (await tablet(page).getByRole('listitem').all()).slice(0, products)) await box.getByRole('button', { name: '+1 collo' }).click()
    }
    /** Dal nome alla pagina, e ritorno. */
    const thereAndBack = async (from: string): Promise<void> => {
      await button(page, 'Riso').click()
      await isProduct(page, 'Riso')
      assert.equal(await back(page).innerText(), from)
      await back(page).click()
    }
    await button(page, 'Guarda e paga').click()
    await thereAndBack('Carrello')
    await tablet(page).getByRole('button', { name: /^Paga/ }).click()
    await tablet(page).getByRole('table').waitFor()
    await thereAndBack('Ordini inviati')
    await resize(page, SMALLEST)
    await goTo(page, 'Magazzino')
    const name = button(page, 'Riso')
    await name.waitFor()
    // agli ordini inviati ci si era arrivati pagando, e qui con un clic in alto: non c'è niente a cui tornare
    assert.equal(await back(page).count(), 0)
    await page.mouse.move(600, 400)
    await page.mouse.wheel(0, 60)
    await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog] *')].some((node) => node.scrollTop > 40))
    const before = await whereStill(name)
    await name.click()
    await isProduct(page, 'Riso')
    const pages = tablet(page).getByRole('navigation', { name: 'Pagine' })
    assert.deepEqual([await back(page).innerText(), await pages.locator('[aria-current]').count()], ['Magazzino', 0])
    // il nome di un arredo chiude il tablet: la vista va lì, e la sua scheda ha in alto da dove si veniva
    await button(page, 'Gondola doppia piccola 1').or(button(page, 'Scaffale a parete piccolo 6')).first().click()
    await tablet(page).waitFor({ state: 'detached' })
    assert.equal((await lines(card(page)))[0], 'Riso')
    await back(page).click()
    await isProduct(page, 'Riso')
    await back(page).click()
    assert.deepEqual(await whereStill(name), before)
    assert.equal(await back(page).count(), 0)
  })
})

test('SC-162: senza uno scaffale nel retro «Aggiungi uno scaffale» apre Costruisci già su quelli giusti; con «‹» si torna al magazzino', async () => {
  await inProducts(async (page) => {
    await goTo(page, 'Magazzino')
    await button(page, 'Aggiungi uno scaffale').click()
    const build = anySection(page), chosen = build.getByRole('navigation', { name: 'Categorie' }).locator('[aria-current]')
    await build.getByRole('listitem').first().waitFor()
    assert.deepEqual([await chosen.allInnerTexts(), await back(page).innerText()], [['Magazzino'], 'Magazzino'])
    // un altro reparto di Costruisci è ancora la pagina in cui si è saltati; e aprire un arredo è un passo in più
    await build.getByRole('button', { name: 'Casse' }).click()
    await build.getByRole('button', { name: 'Cassa compatta' }).click()
    await build.getByRole('heading', { name: 'Cassa compatta' }).waitFor()
    assert.equal(await back(page).innerText(), 'Casse')
    await back(page).click()
    await build.getByRole('listitem').first().waitFor()
    assert.deepEqual([await chosen.allInnerTexts(), await back(page).innerText()], [['Casse'], 'Magazzino'])
    await back(page).click()
    await tablet(page).getByText('Qui vedrai la merce che non è in sala.').waitFor()
  }, 'rules=real&game=new')
})
