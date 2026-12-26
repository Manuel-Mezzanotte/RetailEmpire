// Chi è abituato ai doppi clic li fa anche sui pulsanti. Su «Compra» il tablet si chiude al primo, e il secondo cade sul negozio che c'era sotto.
// Deciso dal direttore: con un arredo in mano un clic compra solo se il puntatore si è già mosso sul negozio di almeno 10 punti, o se è passato
// mezzo secondo da quando lo si è preso.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { balance, button, close, open, tablet, withShopPage } from './shop-page'

const OPEN = 'prova-giro-1-a, 5: il secondo clic compra l’arredo lì sotto, prima che si sia vista la sagoma'
const SHELF = 'Scaffale a parete piccolo'

/** Segna dove e quando si preme il mouse. È un testo e non una funzione: vedi ./what-runs.ts. */
const LISTEN = `(() => {
  window.__presses = []
  addEventListener('pointerdown', ({ timeStamp, target }) => window.__presses.push([timeStamp, target.closest('button')?.innerText.trim() ?? target.tagName]), true)
})()`

/**
 * Preme «Compra», si sposta di `moved` punti e preme ancora: due clic in fretta, uno sul pulsante e uno sul negozio lì sotto. Fra i due deve
 * passare meno di mezzo secondo: se il computer è occupato e ne passa di più, il secondo compra a ragione, e si rifà da capo.
 */
async function pressTwice(page: Page, name: string, moved = 0): Promise<void> {
  for (let again = 0; again < 6; again++) {
    await button(page, 'Costruisci').click()
    const buy = tablet(page).getByRole('listitem').filter({ has: button(page, name) }).getByRole('button', { name: 'Compra' })
    // il tablet si apre con un movimento: `hover` aspetta che sia fermo
    await buy.hover()
    const { x, y, width, height } = (await buy.boundingBox())!, middle = { x: x + width / 2, y: y + height / 2 }
    await page.evaluate('window.__presses.length = 0')
    await page.mouse.click(middle.x, middle.y)
    if (moved) await page.mouse.move(middle.x + moved, middle.y)
    await page.mouse.click(middle.x + moved, middle.y)
    const presses = await page.evaluate('window.__presses') as [time: number, where: string][]
    assert.equal(presses.length, 2)
    const [[first, on], [second, under]] = presses
    if (on === 'Compra' && under === 'CANVAS' && second - first < 400) return
    await close(page)
    await open(page)
  }
  assert.fail('fra due clic passa sempre quasi mezzo secondo: qui la prova non vale niente')
}
/** Dopo un momento il saldo è ancora quello, e l'arredo è in mano: nella barra si può annullare. */
async function stillInHand(page: Page, wanted: string, what: string): Promise<void> {
  await page.waitForTimeout(600)
  await balance(page, wanted).catch(() => assert.fail(`${what}: comprato senza averlo posato`))
  await page.getByText('Annulla', { exact: true }).waitFor()
}
const withNewShop = (run: (page: Page) => Promise<void>): Promise<void> => withShopPage('/dev/ui/shop?rules=real&world=real&game=new', async (page) => {
  await page.evaluate(LISTEN)
  await open(page)
  await balance(page, '1.500 €')
  await run(page)
})

test('CO-42: un doppio clic su «Compra» prende in mano l’arredo e basta; dopo mezzo secondo, anche a mano ferma, un clic lo compra', { todo: OPEN }, async () => {
  for (const [name, left] of [[SHELF, '1.350 €'], ['Scaffale a parete grande', '1.120 €']] as const) await withNewShop(async (page) => {
    await pressTwice(page, name)
    await stillInHand(page, '1.500 €', name)
    await page.mouse.down()
    await page.mouse.up()
    await balance(page, left)
  })
})
test('CO-42: una mano che trema fra i due clic non compra, e chi porta l’arredo sul negozio e clicca subito sì', { todo: OPEN }, async () => {
  await withNewShop(async (page) => {
    await pressTwice(page, SHELF, 6)
    await stillInHand(page, '1.500 €', 'spostandosi di 6 punti')
    await page.keyboard.press('Escape')
    await pressTwice(page, SHELF, 30)
    await balance(page, '1.350 €')
  })
})
