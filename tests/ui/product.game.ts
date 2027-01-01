// Saltare da una pagina all'altra e tornare indietro (capitolo 8, SC-04, SC-13, SC-162), e la pagina di un prodotto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, whereStill } from './looking'
import { add, inOrder, names, orderIt, pages, pay, tablet } from './products-page'
import { button, lines, tablet as anySection } from './shop-page'
import { card, SMALLEST } from './states'

const goTo = (page: Page, name: 'Ordina' | 'Magazzino'): Promise<void> => pages(page).getByRole('button', { name }).click()
/** Il «‹», dovunque sia: nel tablet o in una scheda. Dove porta lo dice a chi legge ad alta voce, e a chi ci ferma il mouse. */
const back = (page: Page): Locator => page.getByRole('button', { name: /^Indietro: / })
const where = async (page: Page): Promise<string> => ((await back(page).getAttribute('aria-label')) ?? await back(page).innerText()).replace(/^Indietro: /, '')
/** Una parte della pagina di un prodotto, riga per riga: quando compare è già tutta scritta. */
async function part(page: Page, name: string): Promise<string[]> {
  const box = tablet(page).getByRole('region', { name, exact: true })
  await box.locator('dt, li, p').first().waitFor()
  return lines(box)
}
const isProduct = (page: Page, name: string): Promise<void> => tablet(page).getByRole('heading', { level: 2, name, exact: true }).waitFor()
const openProduct = async (page: Page, name: string): Promise<void> => {
  await button(page, name).click()
  await isProduct(page, name)
}

test('SC-84, ME-09: la pagina di un prodotto: dov’è la merce, con l’ora di ciò che arriva, quanti se ne sono venduti oggi e negli ultimi sette giorni, e i suoi ripiani con i pezzi e il posto', async () => {
  await inOrder(async (page) => {
    await openProduct(page, 'Latte fresco')
    assert.deepEqual(await part(page, 'Dov’è la merce'), [
      '10:40', '24', ', 24 arrivano alle 10:40', 'in viaggio', '0', 'allo scarico', '8', 'in magazzino', '10', 'in sala', '6', 'venduti oggi', '31', 'venduti negli ultimi 7 giorni',
    ])
    assert.deepEqual(await part(page, 'I suoi ripiani'), [
      'Frigorifero a due porte 1,', 'primo ripiano a sinistra', '8 su 8', 'Frigorifero a due porte 1,', 'secondo ripiano a sinistra', '2 su 8', 'Frigorifero a due porte 1,', 'terzo ripiano a sinistra', '0 su 8',
    ])
    // il prezzo, quanto costa, quello consigliato e quanto se ne guadagna: 1,60 − 0,60
    const said = await lines(tablet(page))
    assert.deepEqual(said.slice(said.indexOf('Costo 0,60 €'), said.indexOf('10:40')), ['Costo 0,60 €', 'Consigliato 1,60 €', 'guadagni', '+1,00 €', 'Torna a 1,60 €'])
  }, 'show=full')
  // mai comprato: niente da nessuna parte, e niente da rifornire
  await inOrder(async (page) => {
    await openProduct(page, 'Polenta')
    assert.deepEqual(await part(page, 'I suoi ripiani'), ['Non ha un ripiano in sala.'])
    assert.deepEqual((await part(page, 'Dov’è la merce')).filter((_, at) => at % 2 === 0), ['0', '0', '0', '0', '0', '0'])
    assert.equal(await tablet(page).getByRole('button', { name: 'Rifornisci tutti' }).count(), 0)
  }, 'show=empty')
})

test('SC-84, SC-165: «Ordina» ne mette nel carrello un collo, una volta sola, e «Rifornisci tutti» lo porta ai suoi ripiani; le buste di carta hanno le casse', async () => {
  await inOrder(async (page) => {
    await openProduct(page, 'Spaghetti')
    await part(page, 'Dov’è la merce')
    await orderIt(page).click()
    await pay(page, '22,00 €').waitFor()
    assert.equal(await where(page), 'Spaghetti')
    await back(page).click()
    await isProduct(page, 'Spaghetti')
    await orderIt(page).click()
    await pay(page, '22,00 €').waitFor()
    // chi dal carrello sceglie una pagina in alto è andato altrove da sé: non c'è più niente a cui tornare
    await goTo(page, 'Ordina')
    await button(page, 'Yogurt').waitFor()
    assert.equal(await back(page).count(), 0)
    // le buste di carta sono alle casse, e non si vendono (ME-111)
    await openProduct(page, 'Buste di carta')
    assert.deepEqual(await part(page, 'Le casse'), ['Cassa 1', '340 su 500', 'Cassa 2', '500 su 500'])
    assert.deepEqual((await part(page, 'Dov’è la merce')).slice(-2), ['840', 'alle casse'])
    assert.equal(await tablet(page).getByText(/^(Costo|Consigliato) /).count(), 0)
    // spento, il pulsante dice perché
    await tablet(page).getByText('Buste di carta: non c’è niente da portare').waitFor()
    await back(page).click()
    await openProduct(page, 'Spaghetti')
    await tablet(page).getByRole('button', { name: 'Rifornisci tutti' }).waitFor()
    // Invio è come «Rifornisci tutti», il pulsante principale (SC-165)
    await page.keyboard.press('Enter')
    // finché non li porta nessuno, dei pezzi in mano non si parla (ME-10)
    assert.equal(await tablet(page).getByText(/in mano$/).count(), 0)
    await page.keyboard.press('Space')
    await tablet(page).getByText(/in mano$/).waitFor({ timeout: 60_000 })
  })
})

test('SC-04, SC-13: ogni nome di prodotto apre la sua pagina, e lì un ripiano porta nel negozio; con «‹» si rifà la strada, e l’elenco è allo stesso punto', async () => {
  await inOrder(async (page) => {
    // un ordine grande: il magazzino non sta più in una pagina
    const goods = await names(page)
    for (const name of goods.slice(0, 13)) await add(page, name)
    /** Dal nome alla pagina, e ritorno. */
    const thereAndBack = async (from: string): Promise<void> => {
      await openProduct(page, 'Riso')
      assert.equal(await where(page), from)
      await back(page).click()
    }
    await button(page, 'Guarda e paga').click()
    await thereAndBack('Carrello')
    await tablet(page).getByRole('button', { name: /^Paga/ }).click()
    await tablet(page).getByRole('list', { name: 'Ordini inviati' }).waitFor()
    await thereAndBack('Ordini inviati')
    await resize(page, SMALLEST)
    await goTo(page, 'Magazzino')
    const box = tablet(page).getByRole('button', { name: /^Riso/ })
    await box.waitFor()
    // agli ordini inviati ci si era arrivati pagando, e qui con un clic in alto: non c'è niente a cui tornare
    assert.equal(await back(page).count(), 0)
    await box.hover()
    await page.mouse.wheel(0, 60)
    await page.waitForFunction(() => [...document.querySelectorAll('[role=dialog] *')].some((node) => node.scrollTop > 40))
    const before = await whereStill(box)
    await box.click()
    await isProduct(page, 'Riso')
    // un prodotto sta sotto «Ordina», da dove si può ordinare; e il «‹» sa che si veniva dal magazzino
    assert.deepEqual([await where(page), await pages(page).locator('[aria-current]').innerText()], ['Magazzino', 'Ordina'])
    // un ripiano chiude il tablet: la vista va lì, e la sua scheda ha in alto da dove si veniva
    await tablet(page).getByRole('region', { name: 'I suoi ripiani' }).getByRole('button').first().click()
    await tablet(page).waitFor({ state: 'detached' })
    await card(page).waitFor()
    assert.equal(await where(page), 'Riso')
    await back(page).click()
    await isProduct(page, 'Riso')
    await back(page).click()
    assert.deepEqual(await whereStill(box), before)
    assert.equal(await back(page).count(), 0)
  })
})

test('SC-162: senza uno scaffale nel retro «Aggiungi uno scaffale» apre Costruisci già su quelli giusti; con «‹» si torna al magazzino', async () => {
  await inOrder(async (page) => {
    await goTo(page, 'Magazzino')
    await button(page, 'Aggiungi uno scaffale').click()
    const build = anySection(page), chosen = build.getByRole('navigation', { name: 'Categorie' }).locator('[aria-current]')
    await build.getByRole('listitem').first().waitFor()
    assert.deepEqual([await chosen.innerText(), await where(page)], ['Magazzino', 'Magazzino'])
    // un'altra categoria di Costruisci è ancora la pagina in cui si è saltati; e aprire un arredo è un passo in più
    await build.getByRole('button', { name: 'Casse' }).click()
    await build.getByRole('button', { name: 'Cassa compatta' }).click()
    await build.getByRole('heading', { name: 'Cassa compatta' }).waitFor()
    assert.equal(await where(page), 'Casse')
    await back(page).click()
    await build.getByRole('listitem').first().waitFor()
    assert.deepEqual([await chosen.innerText(), await where(page)], ['Casse', 'Magazzino'])
    await back(page).click()
    await tablet(page).getByText('Qui vedrai la merce che non è in sala.').waitFor()
  }, 'rules=real&game=new')
})

test('SC-84, SC-183: quando il nome di uno scaffale non ci sta su una riga, il suo numero non resta mai da solo', async () => {
  await inOrder(async (page) => {
    await resize(page, SMALLEST)
    await openProduct(page, 'Riso')
    const name = tablet(page).getByRole('region', { name: 'I suoi ripiani' }).getByText(/^Scaffale a parete .+ \d+,?$/).first()
    await name.waitFor()
    /** Le righe in cui il browser l'ha scritto davvero. */
    const written = (width: number): Promise<string[]> => name.evaluate((node, width) => {
      node.style.maxWidth = `${width}px`
      const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT).nextNode()!, all = new Map<number, string>()
      ;[...text.nodeValue!].forEach((letter, at) => {
        const range = document.createRange()
        range.setStart(text, at)
        range.setEnd(text, at + 1)
        const { y } = range.getBoundingClientRect()
        all.set(y, (all.get(y) ?? '') + letter)
      })
      return [...all.values()].map((row) => row.replaceAll('\u00a0', ' ').trim())
    }, width)
    // con il posto che ha qui sta su una riga; in uno sempre più stretto, come con un nome più lungo, va a capo
    const all: string[][] = []
    for (let width = 260; width >= 80; width -= 20) all.push(await written(width))
    for (const rows of all) assert.match(rows.at(-1) ?? '', /^\D+ \d+,?$/, JSON.stringify(all))
    assert.deepEqual([all[0].length, all.some((rows) => rows.length > 1)], [1, true], JSON.stringify(all))
  }, 'rules=real&game=full-plan')
})
