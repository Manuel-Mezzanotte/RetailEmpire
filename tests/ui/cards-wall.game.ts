// Le schede di un pezzo di muro e dell'insegna (capitolo 8, SC-45, SC-59, SC-64). Con le regole vere, sulla mappa piatta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { getStructure } from '@/catalog'
import { format } from '@/text'
import { whereStill } from './looking'
import { balance, button, cell, inShop, lines, tablet } from './shop-page'
import { card } from './states'

/** Quanto costa una vetrata lo dice il catalogo, quanto torna la sua scheda. */
const START = 150_000, PRICE = getStructure('structure-window').price, euros = (cents: number): string => format.it.money(cents).replaceAll('\u00a0', ' ')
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
const WINDOW = 'Vetrata nel muro esterno', FACTS = [WINDOW, 'Larghezza: 1 casella', 'Cambia pezzo', 'Dipingi', 'Sposta', 'Demolisci']

test('SC-45, SC-05, CO-30 e CO-35: «Demolisci» chiede al posto della scheda e dice quanto torna; con «Annulla» e con Esc si ritrova uguale; tolta la vetrata torna quella cifra, e la scheda è del muro che si è richiuso', async () => {
  await inShop(async (page) => {
    await buyWindow(page)
    assert.deepEqual(await open(page, WINDOW, 4), FACTS)
    const { x, y } = await whereStill(card(page))
    assert.notEqual(await wallColor(page, 4), RED)
    let back = 0
    for (const leave of [() => button(page, 'Annulla').click(), () => page.keyboard.press('Escape')]) {
      await button(page, 'Demolisci').click()
      await question(page).waitFor()
      const [name, ask, said, ...choices] = await lines(card(page))
      assert.deepEqual([name, ask, choices], [WINDOW, 'Demolire questo pezzo?', ['Annulla', 'Demolisci']])
      back = Number(/^Ti tornano (\d+) €$/.exec(said)?.[1]) * 100
      assert.ok(back > 0 && back < PRICE, said)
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
    await balance(page, euros(START - PRICE + back))
    await page.getByRole('region', { name: 'Muro', exact: true }).waitFor()
    assert.deepEqual(await lines(card(page)), ['Muro', 'Larghezza: 1 casella', 'Cambia pezzo', 'Dipingi', 'I muri esterni chiudono l’edificio', 'Demolisci'])
    assert.equal(await button(page, 'Demolisci').getAttribute('aria-disabled'), 'true')
  }, NEW)
})

test('SC-59, CO-33: «Cambia pezzo» mette in mano un pezzo dalla barra in basso, «Sposta» quel pezzo, gratis; con Esc non è cambiato niente', async () => {
  await inShop(async (page) => {
    await buyWindow(page)
    await open(page, 'Muro', 3)
    await button(page, 'Cambia pezzo').click()
    await page.getByRole('list', { name: 'I pezzi di muro' }).getByRole('button').nth(4).waitFor()
    assert.equal(await card(page).count(), 0)
    // un altro, non quello che c'è già
    assert.equal(await page.getByRole('list', { name: 'I pezzi di muro' }).getByRole('button', { pressed: true }).getAttribute('aria-label').then((name) => name?.replaceAll('\u00a0', ' ')), `Muro con finestra, ${euros(getStructure('structure-wall-with-window').price)}`)
    await page.keyboard.press('Escape')
    await open(page, WINDOW, 4)
    await button(page, 'Sposta').click()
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
    const row = (name: string): Locator => card(page).getByRole('radiogroup', { name }), colors = async (): Promise<string[]> => (await lines(card(page))).slice(2, 6)
    const pick = (name: string, color: string): Promise<void> => row(name).locator('label').filter({ has: page.getByRole('radio', { name: color, exact: true }) }).click()
    assert.deepEqual(await colors(), ['Principale', 'Verde', 'Secondario', 'Arancio'])
    await pick('Principale', 'Blu')
    await pick('Secondario', 'Viola')
    assert.deepEqual(await colors(), ['Principale', 'Blu', 'Secondario', 'Viola'])
    assert.ok(await row('Principale').getByRole('radio', { name: 'Viola, già scelto nell’altra riga' }).isDisabled())
    await button(page, 'Chiudi').click()
    await card(page).waitFor({ state: 'detached' })
    await open(page, 'Insegna', at, 0.45)
    assert.deepEqual(await colors(), ['Principale', 'Blu', 'Secondario', 'Viola'], 'con la ✕ restano')
    await pick('Principale', 'Lampone')
    await button(page, 'Annulla').click()
    await card(page).waitFor({ state: 'detached' })
    await open(page, 'Insegna', at, 0.45)
    assert.deepEqual(await colors(), ['Principale', 'Blu', 'Secondario', 'Viola'], 'con «Annulla» tornano quelli trovati')
  }, NEW)
})
