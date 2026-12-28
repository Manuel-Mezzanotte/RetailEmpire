// I pezzi di muro: da «Strutture» o dalla barra in basso, uno per clic (capitolo 8, SC-44). Con le regole vere, sulla mappa piatta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, where } from './looking'
import { balance, button, cell, inShop, lines, tablet } from './shop-page'

/** Una partita nuova: 1.500 €, e muri pieni tutto intorno. */
const NEW = 'rules=real&game=new'
const bar = (page: Page): Locator => page.getByRole('list', { name: 'I pezzi di muro' }).locator('..')
const pieces = (page: Page): Locator => bar(page).getByRole('list').getByRole('button')
const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')
/** La facciata: il bordo sotto la riga 11, dove finisce la sala. */
async function front(page: Page, col: number): Promise<{ x: number; y: number }> {
  const { x, y } = cell(col, 11.5)
  await page.mouse.move(x + 3, y + 3)
  await page.mouse.move(x, y)
  return { x, y }
}
/** Apre «Costruisci › Strutture» e prende in mano un pezzo. */
async function take(page: Page, name: string): Promise<void> {
  await button(page, 'Costruisci').click()
  await tablet(page).getByRole('button', { name: 'Strutture', exact: true }).click()
  await tablet(page).getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) }).getByRole('button', { name: 'Metti' }).click()
  await tablet(page).waitFor({ state: 'detached' })
  await pieces(page).nth(4).waitFor()
}
const says = async (page: Page, text: string): Promise<void> => { await bar(page).getByText(text, { exact: true }).waitFor({ timeout: 5_000 }) }

test('SC-73: «Strutture» ha i cinque pezzi di muro, con quanto sono larghi e il prezzo, e «Dipingi», che è gratis; in «Tutto» ci sono solo gli arredi, ma cercandoli si trovano', async () => {
  await inShop(async (page) => {
    await button(page, 'Costruisci').click()
    const boxes = tablet(page).getByRole('listitem')
    await tablet(page).getByText('8 articoli').waitFor()
    await tablet(page).getByRole('button', { name: 'Strutture', exact: true }).click()
    await boxes.nth(5).waitFor()
    assert.deepEqual(await Promise.all((await boxes.all()).map(lines)), [
      ['Muro', '1 casella', 'Gratis', 'Metti'], ['Muro con finestra', '1 casella', '30 €', 'Metti'], ['Muro con finestra grande', '2 caselle', '90 €', 'Metti'],
      ['Vetrata nel muro esterno', '1 casella', '60 €', 'Metti'], ['Ingresso o portone', '2 caselle', '300 €', 'Metti'],
      ['Pareti e pavimenti', '26 colori', 'Gratis', 'Dipingi'],
    ])
    await tablet(page).getByRole('searchbox').fill('vetrata')
    await tablet(page).getByText('1 articolo').waitFor()
    assert.deepEqual((await lines(boxes.first()))[0], 'Vetrata nel muro esterno')
    await tablet(page).getByRole('searchbox').fill('dipingi')
    await boxes.filter({ hasText: 'Pareti e pavimenti' }).waitFor()
  }, NEW)
})

test('SC-44: un pezzo per clic, e resta in mano: la barra dice quanto costa e quanto resta, che cosa copre, quanti se ne sono messi e quanto si è speso', async () => {
  await inShop(async (page) => {
    await take(page, 'Vetrata nel muro esterno')
    assert.deepEqual(await pieces(page).evaluateAll((all) => all.map((one) => `${one.getAttribute('aria-label')?.replaceAll('\u00a0', ' ')}${one.getAttribute('aria-pressed') === 'true' ? ' in mano' : ''}`)), [
      'Muro, Gratis', 'Muro con finestra, 30 €', 'Muro con finestra grande, 90 €', 'Vetrata nel muro esterno, 60 € in mano', 'Ingresso o portone, 300 €',
    ])
    await says(page, '60 €, restano 1.440 €')
    for (const [col, left, text] of [[4, '1.440 €', 'Messo 1 pezzo, spesi 60 €'], [5, '1.380 €', 'Messi 2 pezzi, spesi 120 €']] as const) {
      const { x, y } = await front(page, col)
      await says(page, 'Al posto di: Muro, non torna niente')
      await page.mouse.click(x, y)
      await balance(page, left)
      await says(page, text)
    }
    // si cambia pezzo da qui, senza il tablet, e il conto va avanti. Sulla vetrata appena messa: torna la metà, e basta la differenza
    await pieces(page).nth(1).click()
    const { x, y } = await front(page, 5)
    await says(page, 'Al posto di: Vetrata nel muro esterno, tornano 30 €')
    await says(page, '30 €, restano 1.380 €')
    await page.mouse.click(x, y)
    await says(page, 'Messi 3 pezzi, spesi 150 €')
    await balance(page, '1.380 €')
    assert.equal(await tablet(page).count(), 0)
    // finito, si ricomincia da zero
    await page.keyboard.press('Escape')
    await bar(page).waitFor({ state: 'detached' })
    await take(page, 'Muro')
    assert.equal(await bar(page).getByText(/^Mess/).count(), 0)
  }, NEW)
})

test('SC-44, SO-14: il pezzo si prende in mano anche con pochi soldi, e che non bastano lo dice la sagoma', async () => {
  await inShop(async (page) => {
    await take(page, 'Ingresso o portone')
    const { x, y } = await front(page, 5)
    await beside(page).getByText('Ti mancano 200 €').waitFor()
    await page.mouse.click(x, y)
    await balance(page, '100 €')
    assert.equal(await bar(page).getByText(/^Mess/).count(), 0)
  }, 'rules=real&game=first-furniture')
})

test('SC-44: nella finestra più piccola la barra non copre i comandi della vista, e mentre si costruisce i pezzi e i tasti restano dove sono', async () => {
  await inShop(async (page) => {
    await take(page, 'Vetrata nel muro esterno')
    const { x, y } = await front(page, 5), still = (): Promise<unknown> => Promise.all([pieces(page).first(), pieces(page).nth(4), button(page, 'Esc Basta')].map(where)), before = await still()
    await says(page, 'Al posto di: Muro, non torna niente')
    await page.mouse.click(x, y)
    await says(page, 'Messo 1 pezzo, spesi 60 €')
    await pieces(page).nth(2).click()
    assert.deepEqual(await still(), before)
    await resize(page, { width: 1152, height: 620 })
    const whole = await where(bar(page)), view = await where(button(page, 'Muri').locator('..'))
    assert.ok(whole.x > view.x + view.width && whole.x + whole.width < 1152, JSON.stringify({ whole, view }))
  }, NEW)
})

test('i numeri di SC-E11: il primo giorno una vetrata da 60 € porta il saldo da 1.500 a 1.440 €, e demolendola ne tornano 30', async () => {
  await inShop(async (page) => {
    await balance(page, '1.500 €')
    await take(page, 'Vetrata nel muro esterno')
    const { x, y } = await front(page, 4)
    await page.mouse.click(x, y)
    await balance(page, '1.440 €')
    // il pezzo è ancora in mano
    assert.equal(await pieces(page).nth(3).getAttribute('aria-pressed'), 'true')
    await page.keyboard.press('Escape')
    await bar(page).waitFor({ state: 'detached' })
    await page.mouse.click(x, y)
    await button(page, 'Demolisci').click()
    await page.getByText('Ti torna la metà: 30 €').waitFor()
    await page.getByRole('region', { name: 'Vetrata nel muro esterno' }).getByRole('button', { name: 'Demolisci' }).click()
    await balance(page, '1.470 €')
  }, NEW)
})
