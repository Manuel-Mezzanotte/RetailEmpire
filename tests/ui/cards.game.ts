// Le schede di ciò che si sceglie nel negozio (capitolo 8, SC-02, SC-54…SC-56). Con le regole vere, sulla mappa piatta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { where, whereStill } from './looking'
import { button, cell, inShop, lines, point, tablet, take } from './shop-page'

/** Il negozio di CO-E7, pieno: 26 arredi con la loro merce. */
const FULL = 'rules=real&game=full-plan'
/** Alle 08:58 del primo giorno: tre pacchi da montare, una cassa che arriva fra due minuti, uno scaffale fra un'ora. */
const FIRST = 'rules=real&game=first-furniture'
const card = (page: Page): Locator => page.locator('section[aria-labelledby]')
const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')

/** Clicca una casella, e dice che cosa si legge nella scheda di ciò che c'è sopra. */
async function openCard(page: Page, name: string, col: number, row: number): Promise<string[]> {
  const { x, y } = await point(page, col, row)
  await page.mouse.click(x, y)
  await page.getByRole('region', { name, exact: true }).getByText('Pagato').waitFor()
  return lines(card(page))
}

test('SC-02: il tablet sta al centro e lascia vedere il negozio intorno; la scheda sta a destra, sotto la barra in alto, alta quanto serve', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Cassa 1', 9, 9)
    const small = await whereStill(card(page))
    assert.deepEqual([small.width, small.x + small.width], [340, 1268])
    assert.ok(small.y > 44 && small.y < 64, JSON.stringify(small))
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    const tall = await whereStill(card(page))
    assert.deepEqual([tall.x, tall.y, tall.width], [small.x, small.y, small.width])
    assert.ok(tall.height > small.height * 2 && tall.y + tall.height < 720, JSON.stringify({ small, tall }))
    await page.keyboard.press('1')
    const { x, y, width, height } = await whereStill(tablet(page))
    // il 91% della finestra in larghezza e il 92% in altezza: 1165 × 662
    assert.ok(Math.abs(width - 1165) < 1 && Math.abs(height - 662) < 1.5, `${width} × ${height}`)
    assert.ok(Math.abs(x + width / 2 - 640) < 1 && Math.abs(y + height / 2 - 360) < 1.5, JSON.stringify({ x, y, width, height }))
  }, FULL)
})

test('SC-54: in una scheda si legge sempre nello stesso ordine: nome e mirino, che cosa succede, che cosa c’è dentro, i numeri; e ciò che non esiste non c’è', async () => {
  await inShop(async (page) => {
    const read = await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    assert.deepEqual(read, [
      'Frigorifero a due porte 1', 'Burro: nessun pezzo in sala.',
      'Latte fresco', '8/8', 'Latte fresco', '8/8', 'Latte fresco', '8/8', 'Latte fresco', '3/8', 'Latte fresco', '0/8',
      'Yogurt', '14/20', 'Yogurt', '20/20', 'Burro', '0/25', '!', 'Mozzarella', '6/20', 'Panna', '20/20',
      'Pagato 1.250 €',
    ])
    const [name, find, says, shelves, paid] = await Promise.all([
      card(page).getByRole('heading'), button(page, 'Porta la vista qui'), card(page).getByText('Burro: nessun pezzo in sala.'), card(page).getByRole('list'), card(page).getByText('Pagato'),
    ].map(where))
    assert.ok(Math.abs(name.y + name.height / 2 - find.y - find.height / 2) < 2 && find.x > name.x, 'il mirino non è sulla riga del nome')
    assert.ok(name.y + name.height <= says.y && says.y + says.height <= shelves.y && shelves.y + shelves.height <= paid.y, JSON.stringify({ name, says, shelves, paid }))
    // una cassa ha un ripiano solo, quello delle sue buste (ME-112)
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), ['Cassa 1', 'Non manca niente.', 'Buste di carta', '500/500', 'Pagato 600 €'])
  }, FULL)
  // un pacco da montare non ha ancora ripiani: quell'elenco non c'è, nemmeno vuoto
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    assert.equal(await card(page).getByRole('list').count(), 0)
  }, FIRST)
})

test('SC-55: ogni arredo ha il suo numero, e si legge uguale nella scheda, accanto al puntatore e nei rifiuti', async () => {
  await inShop(async (page) => {
    for (const [name, col, row] of [['Cassa 1', 9, 9], ['Cassa 2', 9, 7], ['Scaffale a parete grande 2', 4, 10]] as const) {
      assert.equal((await openCard(page, name, col, row))[0], name)
      assert.match((await lines(beside(page)))[0], new RegExp(`^${name}($| · )`))
      await take(page, 'Cassa compatta')
      await point(page, col, row)
      await beside(page).getByText(`Qui c’è già: ${name}`, { exact: true }).waitFor()
      await page.keyboard.press('Escape')
    }
    // una cassa in più ha il numero dopo, e le altre tengono il loro
    await take(page, 'Cassa compatta')
    const { x, y } = await point(page, 9, 5)
    await beside(page).locator('svg.lucide-check').waitFor()
    await page.mouse.click(x, y)
    await beside(page).getByText('Cassa 3 · in arrivo').waitFor()
    assert.equal((await openCard(page, 'Cassa 2', 9, 7))[0], 'Cassa 2')
  }, FULL)
})

test('SC-56: la prima frase dice che cosa succede, e comincia dal problema; se va tutto bene dice anche quello', async () => {
  await inShop(async (page) => {
    for (const [name, col, row, says] of [
      ['Frigorifero a due porte 1', 8, 2, 'Burro: nessun pezzo in sala.'], ['Frigorifero a due porte 2', 10, 2, 'Non manca niente.'], ['Scaffale industriale piccolo 1', 16, 2, 'Qui c’è ancora posto.'],
    ] as const) assert.equal((await openCard(page, name, col, row))[1], says)
  }, FULL)
  await inShop(async (page) => {
    assert.equal((await openCard(page, 'Scaffale a parete piccolo 1', 2, 2))[1], 'Nessun prodotto: scegli che cosa metterci.')
  }, 'rules=real&game=first-fridge')
})

test('SC-56: la frase cambia da sola: la cassa in viaggio dice fra quanto arriva, e quando arriva la stessa scheda dice che è da montare', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 1', 2, 2), ['Scaffale a parete piccolo 1', 'Da montare: 15 minuti.', 'Monta', 'Pagato 150 €'])
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), ['Cassa 1', 'Arriva tra 2 minuti', 'Pagato 600 €'])
    // due minuti di gioco sono due secondi
    await page.keyboard.press('Space')
    await card(page).getByText('Arriva tra 1 minuto', { exact: true }).waitFor()
    await card(page).getByText('Da montare: 30 minuti.', { exact: true }).waitFor()
    await page.keyboard.press('Space')
    assert.deepEqual(await lines(card(page)), ['Cassa 1', 'Da montare: 30 minuti.', 'Monta', 'Pagato 600 €'])
  }, FIRST)
})

test('SC-57: la riga dopo dice chi se ne occupa: per ora solo tu, sia per un pacco da montare sia per la merce che manca', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await button(page, 'Monta').click()
    await card(page).getByText('Te ne stai già occupando.').waitFor()
    // la riga ha preso il posto del pulsante
    assert.deepEqual(await lines(card(page)), ['Scaffale a parete piccolo 1', 'Da montare: 15 minuti.', 'Te ne stai già occupando.', 'Pagato 150 €'])
    // nella scheda di un altro pacco invece non c'è: di quello non se ne occupa nessuno
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 2', 3, 2), ['Scaffale a parete piccolo 2', 'Da montare: 15 minuti.', 'Monta', 'Pagato 150 €'])
  }, FIRST)
  await inShop(async (page) => {
    const [name, says, coming, first] = await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    assert.deepEqual([name, says, coming, first], ['Frigorifero a due porte 1', 'Burro: nessun pezzo in sala.', 'Ci stai già portando la merce.', 'Latte fresco'])
  }, 'show=full')
})

test('SC-58: con un clic su «Monta», o con Invio, parte il proprietario; se lo si manda altrove il lavoro fatto resta, e si riprende da lì', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    const before = await whereStill(card(page)), coming = card(page).getByText('Te ne stai già occupando.')
    // in pausa l'ordine si prende lo stesso, e un clic doppio vale come uno (PA-44)
    await button(page, 'Monta').dblclick()
    await coming.waitFor()
    assert.equal(await button(page, 'Monta').count(), 0)
    assert.deepEqual(await whereStill(card(page)), before, 'la scheda si è mossa sotto il puntatore')
    // ci va, e i minuti calano mentre ci lavora
    await page.keyboard.press('Space')
    await card(page).getByText('Da montare: 13 minuti.').waitFor()
    const { x, y } = cell(9, 5)
    await page.mouse.click(x, y, { button: 'right' })
    await coming.waitFor({ state: 'detached' })
    const [, left] = await lines(card(page))
    assert.match(left, /^Da montare: 1[23] minuti\.$/)
    // fermo, i minuti non calano più
    await page.waitForTimeout(1_500)
    assert.equal((await lines(card(page)))[1], left)
    await page.keyboard.press('Enter')
    await coming.waitFor()
    assert.equal((await lines(card(page)))[1], left)
    await card(page).getByText('Da montare: 11 minuti.').waitFor()
  }, FIRST)
})

test('cliccando un ripiano la scheda si apre su quello: è lo stesso che si legge accanto al puntatore', async () => {
  await inShop(async (page) => {
    // il frigorifero 1 sta alle caselle 8 e 9, e la mappa ne disegna i ripiani in due file da cinque, una per porta
    const left = cell(8, 2).x - 21, top = cell(8, 2).y - 21
    for (const [shelf, wanted] of [[1, 'Latte fresco 8 su 8'], [4, 'Latte fresco 3 su 8'], [8, 'Burro 0 su 25'], [10, 'Panna 20 su 20']] as const) {
      const x = left + ((shelf - 1) % 5 + 0.5) * (84 / 5), y = top + (shelf > 5 ? 0.75 : 0.25) * 42
      await page.mouse.move(x + 3, y)
      await page.mouse.move(x, y)
      await beside(page).getByText(`Frigorifero a due porte 1 · ${wanted}`).waitFor()
      await page.mouse.click(x, y)
      const chosen = card(page).locator('li[aria-current]')
      await card(page).locator(`li:nth-child(${shelf})[aria-current]`).waitFor()
      assert.equal(await chosen.count(), 1)
      assert.equal((await lines(chosen)).slice(0, 2).join(' '), wanted.replace(' su ', '/'))
    }
  }, FULL)
})
