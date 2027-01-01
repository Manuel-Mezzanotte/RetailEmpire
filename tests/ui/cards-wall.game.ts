// Le schede di un pezzo di muro e dell'insegna (capitolo 8, SC-45, SC-59, SC-64). Con le regole vere, sulla mappa piatta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { getStructure } from '@/catalog'
import { format } from '@/text'
import { whereStill } from './looking'
import { balance, button, cell, inShop, lines, tablet } from './shop-page'
import { card } from './states'

/** Quanto costa una vetrata lo dice il catalogo. */
/** Ne torna l'80% (CO-35): 120 € di 150. */
const START = 150_000, PRICE = getStructure('structure-window').price, BACK = 12_000, euros = (cents: number): string => format.it.money(cents).replaceAll('\u00a0', ' ')
/** Una partita nuova: 1.500 €, e muri pieni tutto intorno tranne l'ingresso. */
const NEW = 'rules=real&game=new'
/** Clicca la facciata, sotto la riga 11, dove finisce la sala; `out`: quanto più in fuori, in caselle. */
async function clickFront(page: Page, col: number, out = 0): Promise<void> {
  const { x, y } = cell(col, 11.5 + out)
  await page.mouse.move(x + 3, y + 3)
  await page.mouse.move(x, y)
  await page.mouse.click(x, y)
}
/** Apre la scheda di ciò che c'è lì, e aspetta che sia la sua. */
async function open(page: Page, name: string, col: number, out = 0): Promise<string[]> {
  await clickFront(page, col, out)
  await page.getByRole('region', { name, exact: true }).waitFor({ timeout: 5_000 })
  return lines(card(page))
}
/** Compra una vetrata e la mette nella colonna 4, poi la lascia. */
async function buyWindow(page: Page): Promise<void> {
  await button(page, 'Costruisci').click()
  await tablet(page).getByRole('button', { name: 'Strutture', exact: true }).click()
  await tablet(page).getByRole('listitem').filter({ has: page.getByText('Vetrata nel muro esterno', { exact: true }) }).getByRole('button', { name: 'Metti' }).click()
  await tablet(page).waitFor({ state: 'detached' })
  await clickFront(page, 4)
  await balance(page, euros(START - PRICE))
  await page.keyboard.press('Escape')
}
/** Di che colore è adesso il muro della facciata, sulla mappa piatta. */
async function wallColor(page: Page, col: number): Promise<string> {
  await page.waitForTimeout(200)
  return page.locator('canvas[data-made-by]').evaluate((canvas: HTMLCanvasElement, { x, y }) => {
    const { left, top, width } = canvas.getBoundingClientRect(), density = canvas.width / width
    return [...canvas.getContext('2d')!.getImageData(Math.round((x - left) * density), Math.round((y - top) * density), 1, 1).data.slice(0, 3)].join(' ')
  }, cell(col, 11.5))
}
const RED = '240 69 58'
const question = (page: Page): Locator => card(page).getByRole('group', { name: 'Demolire questo pezzo?' })
const WINDOW = 'Vetrata nel muro esterno', SWAPS = ['Cambialo con', 'Muro', 'gratis', 'Finestra', '80 €', 'Finestra grande', '200 €', 'Ingresso', '400 €']
const FACTS = [WINDOW, 'Larga 1 casella', ...SWAPS, 'Dipingi', 'Sposta, gratis', 'Se lo togli ti tornano 120 €', 'Demolisci']

test('SC-45, SC-05, CO-30 e CO-35: «Demolisci» chiede al posto della scheda e dice quanto torna; con «Annulla» e con Esc si ritrova uguale; tolta la vetrata torna quella cifra, e la scheda è del muro che si è richiuso', async () => {
  await inShop(async (page) => {
    await buyWindow(page)
    assert.deepEqual(await open(page, WINDOW, 4), FACTS)
    const { x, y } = await whereStill(card(page))
    assert.notEqual(await wallColor(page, 4), RED)
    for (const leave of [() => button(page, 'Annulla').click(), () => page.keyboard.press('Escape')]) {
      await button(page, 'Demolisci').click()
      await question(page).waitFor()
      assert.deepEqual(await lines(card(page)), [WINDOW, 'Ti tornano', '+120,00 €', 'Annulla', 'Demolisci'])
      assert.equal(await wallColor(page, 4), RED, 'ciò che si toglierebbe è rosso')
      const now = await whereStill(card(page))
      assert.deepEqual([now.x, now.y, await card(page).count()], [x, y, 1])
      await leave()
      await question(page).waitFor({ state: 'detached' })
      assert.deepEqual(await lines(card(page)), FACTS)
      assert.notEqual(await wallColor(page, 4), RED)
    }
    await button(page, 'Demolisci').click()
    await question(page).waitFor()
    await card(page).getByRole('button', { name: 'Demolisci' }).click()
    await balance(page, euros(START - PRICE + BACK))
    await page.getByRole('region', { name: 'Muro', exact: true }).waitFor()
    assert.deepEqual(await lines(card(page)), ['Muro', 'Largo 1 casella', 'Cambialo con', 'Finestra', '80 €', 'Finestra grande', '200 €', 'Vetrata', '150 €', 'Ingresso', '400 €', 'Dipingi', 'I muri esterni chiudono l’edificio', 'Demolisci'])
    assert.equal(await button(page, 'Demolisci').getAttribute('aria-disabled'), 'true')
  }, NEW)
})

test('SC-59, CO-128: sotto «Cambialo con» un clic cambia subito il pezzo: si paga il nuovo e torna l’80% del vecchio, e la scheda è già di quello nuovo', async () => {
  await inShop(async (page) => {
    await open(page, 'Muro', 4)
    const swap = (name: string): Locator => card(page).getByRole('button', { name: new RegExp(`^${name}, `) })
    // 80 € la finestra, e un muro che c'era già non rende niente
    await swap('Finestra').click()
    await page.getByRole('region', { name: 'Muro con finestra', exact: true }).waitFor()
    await balance(page, '1.420 €')
    // dalla finestra alla vetrata: 150 € in meno, 64 in più
    await swap('Vetrata').click()
    await page.getByRole('region', { name: WINDOW, exact: true }).waitFor()
    await balance(page, '1.334 €')
    // con un muro, che è gratis, tornano i 120 € della vetrata
    await swap('Muro').click()
    await page.getByRole('region', { name: 'Muro', exact: true }).waitFor()
    await balance(page, '1.454 €')
  }, NEW)
})

test('SC-59, SC-10: con pochi soldi un pezzo troppo caro è spento e dice perché; quelli che si possono avere restano accesi', async () => {
  await inShop(async (page) => {
    // cinque ingressi da 400 € non ci stanno in 1.500: dopo tre ne restano 300
    for (const col of [3, 5, 7]) {
      await open(page, 'Muro', col)
      await card(page).getByRole('button', { name: /^Ingresso, / }).click()
      await page.getByRole('region', { name: /^Ingresso/ }).waitFor()
      await page.keyboard.press('Escape')
    }
    await balance(page, '300 €')
    await open(page, 'Muro', 9)
    const dear = card(page).getByRole('button', { name: /^Ingresso, / })
    assert.deepEqual([await dear.getAttribute('aria-disabled'), await dear.getAttribute('title')].map((one) => one?.replaceAll('\u00a0', ' ')), ['true', 'Ti mancano 100 €'])
    await dear.click({ force: true })
    await card(page).getByRole('button', { name: /^Vetrata, / }).click()
    await balance(page, '150 €')
  }, NEW)
})

test('SC-59, CO-33: «Sposta» prende in mano quel pezzo, gratis; con Esc non è cambiato niente', async () => {
  await inShop(async (page) => {
    await buyWindow(page)
    await open(page, WINDOW, 4)
    await button(page, 'Sposta, gratis').click()
    await page.getByRole('button', { name: /Annulla/ }).waitFor()
    assert.equal(await card(page).count(), 0)
    await page.keyboard.press('Escape')
    await open(page, WINDOW, 4)
    await button(page, 'Sposta, gratis').click()
    await page.getByRole('button', { name: /Annulla/ }).waitFor()
    await clickFront(page, 6)
    await open(page, WINDOW, 6)
    await open(page, 'Muro', 4)
    await balance(page, euros(START - PRICE))
  }, NEW)
})

test('SC-64, SC-190 e PA-21: cliccando l’insegna si cambiano i due colori, che si chiamano per nome; quello dell’altra riga è spento; con la ✕ restano, con «Annulla» tornano quelli trovati', async () => {
  await inShop(async (page) => {
    // l'insegna sta fuori, davanti all'ingresso
    let at = 0
    for (let col = 5; !at && col < 13; col++) {
      await clickFront(page, col, 0.45)
      await page.waitForTimeout(150)
      if (await page.getByRole('region', { name: 'Insegna', exact: true }).count()) at = col
    }
    assert.ok(at > 0, 'l’insegna non si trova')
    const row = (name: string): Locator => card(page).getByRole('group', { name, exact: true }), colors = async (): Promise<string[]> => (await lines(card(page))).slice(-6, -2)
    const pick = (name: string, color: string): Promise<void> => row(name).getByRole('button', { name: color, exact: true }).click()
    assert.deepEqual(await colors(), ['Colore principale', 'Verde', 'Secondo colore', 'Arancio'])
    await pick('Colore principale', 'Blu')
    await pick('Secondo colore', 'Viola')
    assert.deepEqual(await colors(), ['Colore principale', 'Blu', 'Secondo colore', 'Viola'])
    const taken = row('Colore principale').getByRole('button', { name: 'Viola', exact: true })
    assert.deepEqual([await taken.getAttribute('aria-disabled'), await taken.getAttribute('title')], ['true', 'Viola, già scelto nell’altra riga'])
    await taken.click({ force: true })
    assert.deepEqual(await colors(), ['Colore principale', 'Blu', 'Secondo colore', 'Viola'], 'un colore spento non si prende')
    await button(page, 'Chiudi').click()
    await card(page).waitFor({ state: 'detached' })
    await open(page, 'Insegna', at, 0.45)
    assert.deepEqual(await colors(), ['Colore principale', 'Blu', 'Secondo colore', 'Viola'], 'con la ✕ restano')
    await pick('Colore principale', 'Lampone')
    await button(page, 'Annulla').click()
    await card(page).waitFor({ state: 'detached' })
    await open(page, 'Insegna', at, 0.45)
    assert.deepEqual(await colors(), ['Colore principale', 'Blu', 'Secondo colore', 'Viola'], 'con «Annulla» tornano quelli trovati')
  }, NEW)
})
