// «Dipingi»: il riquadro al posto della scheda, il pennello che si trascina, il contagocce (capitolo 8, SC-51 e SC-52). Con le regole vere,
// sulla mappa piatta: di che colore è una parte lo dice il contagocce.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, where, whereStill } from './looking'
import { balance, button, cell, inShop, lines, tablet } from './shop-page'

/** Una partita nuova: il pavimento della sala è grigio chiaro (AS-25), i colori aziendali sono verde e arancio. */
const NEW = 'rules=real&game=new'
const SMALLEST = { width: 1152, height: 620 }
const panel = (page: Page): Locator => page.getByRole('region', { name: 'Dipingi' })
const inPanel = (page: Page, name: string): Locator => panel(page).getByRole('button', { name, exact: true })
const isColor = (page: Page, name: string): Promise<void> => panel(page).locator('b').getByText(name, { exact: true }).waitFor({ timeout: 5_000 })
const canApply = (page: Page): Promise<boolean> => inPanel(page, 'Applica').isEnabled()

async function paint(page: Page): Promise<void> {
  await button(page, 'Costruisci').click()
  await tablet(page).getByRole('button', { name: 'Strutture', exact: true }).click()
  await tablet(page).getByRole('button', { name: 'Dipingi', exact: true }).click()
  await panel(page).waitFor()
  await inPanel(page, 'Pavimento').click()
}
/** Trascina il pennello da una casella a un'altra. */
async function drag(page: Page, from: readonly [number, number], to: readonly [number, number]): Promise<void> {
  const a = cell(...from), b = cell(...to)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y, { steps: 24 })
  await page.mouse.up()
}
/** Di che colore è quella casella nel negozio: ci passa il contagocce. */
async function colorAt(page: Page, col: number, row: number): Promise<string> {
  await inPanel(page, 'Bianco').click()
  await inPanel(page, 'Copia').click()
  const { x, y } = cell(col, row)
  await page.mouse.click(x, y)
  await panel(page).getByRole('button', { name: 'Copia', pressed: false }).waitFor()
  return panel(page).locator('b').innerText()
}

test('SC-51, CO-119: si trascina e si vede prima; «Applica» dà un comando solo, è gratis, e il pennello resta in mano', async () => {
  await inShop(async (page) => {
    await paint(page)
    assert.equal(await tablet(page).count(), 0)
    // si comincia dal primo dei colori aziendali
    await isColor(page, 'Verde')
    assert.equal(await canApply(page), false)
    // come si fa sta nella ⓘ: in vista non c'è nessuna lezione (SC-179)
    assert.doesNotMatch(await panel(page).innerText(), /Trascina/)
    await inPanel(page, 'Che cosa vuol dire: Dipingi').hover()
    await page.getByText(/^Trascina il pennello su muri o pavimenti, poi premi «Applica»\. Da fuori/).filter({ visible: true }).waitFor()
    await drag(page, [3, 4], [6, 4])
    await inPanel(page, 'Applica').click()
    // applicato: non c'è più niente da applicare, e si va avanti
    await panel(page).getByRole('button', { name: 'Applica', disabled: true }).waitFor()
    await balance(page, '1.500 €')
    assert.deepEqual([await colorAt(page, 3, 4), await colorAt(page, 5, 4), await colorAt(page, 6, 4), await colorAt(page, 7, 4)], ['Verde', 'Verde', 'Verde', 'Grigio chiaro'])
  }, NEW)
})

test('SC-51: «Annulla» toglie ciò che si è passato, «Colori iniziali» riporta quello di partenza, e chiudendo senza «Applica» non cambia niente', async () => {
  await inShop(async (page) => {
    await paint(page)
    await drag(page, [3, 4], [5, 4])
    await inPanel(page, 'Annulla').click()
    assert.deepEqual([await canApply(page), await inPanel(page, 'Annulla').isEnabled()], [false, false])
    await drag(page, [3, 4], [5, 4])
    // Invio è «Applica»
    await page.keyboard.press('Enter')
    assert.equal(await colorAt(page, 4, 4), 'Verde')
    await inPanel(page, 'Colori iniziali').click()
    await isColor(page, 'Colore iniziale')
    await drag(page, [4, 4], [5, 4])
    await inPanel(page, 'Applica').click()
    assert.deepEqual([await colorAt(page, 3, 4), await colorAt(page, 4, 4)], ['Verde', 'Grigio chiaro'])
    await inPanel(page, 'Mattone').click()
    await drag(page, [8, 6], [9, 6])
    await page.keyboard.press('Escape')
    await panel(page).waitFor({ state: 'detached' })
    await paint(page)
    // si ricomincia dall'ultimo colore, e ciò che non si era applicato non c'è
    await isColor(page, 'Mattone')
    assert.deepEqual([await canApply(page), await colorAt(page, 8, 6)], [false, 'Grigio chiaro'])
  }, NEW)
})

test('SC-52: con il secchio, «Stanza», basta un clic', async () => {
  await inShop(async (page) => {
    await paint(page)
    await inPanel(page, 'Stanza').click()
    await inPanel(page, 'Verde salvia').click()
    const { x, y } = cell(3, 4)
    await page.mouse.click(x, y)
    await inPanel(page, 'Applica').click()
    // la sala tutta, e il retro no
    assert.deepEqual([await colorAt(page, 9, 9), await colorAt(page, 2, 2), await colorAt(page, 14, 4)], ['Verde salvia', 'Verde salvia', 'Grigio'])
  }, NEW)
})

test('SC-51: dall’alto muri o pavimento, pennello o secchio, la tinta con il suo nome e il contagocce, le 24 tinte, i colori aziendali; in fondo i tre pulsanti. Ci sta anche nella finestra più piccola, e scegliendo non si muove', async () => {
  await inShop(async (page) => {
    await paint(page)
    await resize(page, SMALLEST)
    const card = await whereStill(panel(page)), names = await panel(page).getByRole('button').evaluateAll((all) => all.map((one) => one.getAttribute('aria-label') ?? one.textContent))
    assert.deepEqual([names.slice(0, 8), names.slice(31)], [
      ['Indietro: Strutture', 'Che cosa vuol dire: Dipingi', 'Chiudi', 'Muri', 'Pavimento', 'Un pezzo', 'Stanza', 'Copia'],
      ['Viola', 'Verde', 'Arancio', 'Applica', 'Colori iniziali', 'Annulla'],
    ])
    assert.ok(card.y + card.height < SMALLEST.height, JSON.stringify(card))
    // si vede tutto insieme: niente da scorrere, e ogni pulsante sta dentro il riquadro
    assert.deepEqual(await panel(page).evaluate((node) => {
      const box = node.getBoundingClientRect(), all = [...node.querySelectorAll('button')], foot = node.querySelector('footer')?.getBoundingClientRect().top ?? 0
      return {
        scrolls: [...node.querySelectorAll('*')].filter((one) => one.scrollHeight > one.clientHeight + 1 && getComputedStyle(one).overflowY === 'auto').length,
        cut: all.filter((one) => { const { top, bottom } = one.getBoundingClientRect(); return bottom > box.bottom || (!one.closest('footer') && bottom > foot && top < foot) }).map((one) => one.textContent || one.title),
      }
    }), { scrolls: 0, cut: [] })
    // la tinta scelta si legge, con quanto costa (CO-112)
    assert.deepEqual((await lines(panel(page))).slice(5, 8), ['Verde', 'gratis', 'Copia'])
    const places = (): Promise<unknown> => Promise.all([panel(page), inPanel(page, 'Applica'), inPanel(page, 'Bianco'), inPanel(page, 'Copia')].map(where)), before = await places()
    await inPanel(page, 'Verde petrolio').click()
    // il nome più lungo
    await isColor(page, 'Verde petrolio')
    assert.deepEqual(await places(), before)
    await inPanel(page, 'Colori iniziali').click()
    await inPanel(page, 'Stanza').click()
    const { x, y } = cell(3, 4)
    await page.mouse.click(x, y)
    await page.waitForTimeout(150)
    assert.deepEqual([await canApply(page), await places()], [true, before])
    // da qui si torna a «Strutture» (SC-04)
    await inPanel(page, 'Indietro: Strutture').click()
    await tablet(page).getByRole('button', { name: 'Dipingi', exact: true }).waitFor()
  }, NEW)
})
