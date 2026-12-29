// La posa: la barra in basso, la scritta accanto alla sagoma, il clic che compra (capitolo 8, SC-39…SC-42). Con le regole vere, sulla mappa piatta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { where } from './looking'
import { balance, button, cell, inShop, lines, point, tablet, take } from './shop-page'

/** Una partita nuova, con le regole vere: 1.500 €, e la sala vuota. */
const NEW = 'rules=real&game=new'
/** La barra della posa: quella che c'è finché si ha qualcosa in mano. */
const placing = (page: Page): Locator => button(page, 'Esc Annulla').locator('../..')
/** La scritta accanto al puntatore. */
const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')
const card = (page: Page, name: string): Locator => page.getByRole('region', { name, exact: true })

test('SC-40: in mano un arredo, la barra in basso diventa quella della posa: nome, misure, prezzo, saldo dopo, consegna e montaggio', async () => {
  await inShop(async (page) => {
    const usual = await where(button(page, 'Costruisci').locator('..'))
    await take(page, 'Cassa compatta')
    await placing(page).getByText('Arriva tra').waitFor()
    assert.deepEqual(await lines(placing(page)), ['Cassa compatta · 1 × 1', '600 €, restano 900 €', 'Arriva tra 2 ore, poi 30 minuti di montaggio', 'R', 'Ruota', 'G', 'Griglia', 'Maiusc', 'Un altro', 'Esc', 'Annulla'])
    // sta in fondo come l'altra, che è alta 56 con il suo spessore; ha più righe, è più larga, e non copre i comandi della vista
    const { x, y, width, height } = await where(placing(page)), view = await where(button(page, 'Muri').locator('..'))
    assert.deepEqual([usual.height + 6, y + height], [56, usual.y + usual.height])
    // e resta bassa: di più coprirebbe il marciapiede davanti all'ingresso, che nelle finestre basse le sta subito sopra
    assert.ok(height <= 110, `è alta ${height}`)
    assert.ok(x > view.x + view.width && x + width < 1280, JSON.stringify({ x, width, view }))
    assert.equal(await button(page, 'Costruisci').count(), 0, 'la barra di prima c’è ancora')
    // la griglia si accende e si spegne, come si legge sul suo pulsante
    const grid = button(page, 'G Griglia')
    const before = await grid.getAttribute('aria-pressed')
    await page.keyboard.press('g')
    assert.notEqual(await grid.getAttribute('aria-pressed'), before)
    await grid.click()
    assert.equal(await grid.getAttribute('aria-pressed'), before)
    await button(page, 'Esc Annulla').click()
    assert.deepEqual(await where(button(page, 'Costruisci').locator('..')), usual)
    assert.equal(await placing(page).count(), 0)
  }, NEW)
})

test('SC-40: se dopo la spesa non basterebbero i soldi per aprire, la barra lo dice con il suo triangolo, e comprare si può', async () => {
  await inShop(async (page) => {
    await take(page, 'Frigorifero a due porte')
    const notice = placing(page).getByText('Dopo non bastano per una cassa')
    await notice.waitFor()
    assert.equal(await notice.locator('svg').isVisible(), true)
    assert.deepEqual((await lines(placing(page))).slice(0, 4), ['Frigorifero a due porte · 2 × 1', '1.250 €, restano 250 €', 'Arriva tra 2 ore, poi 40 minuti di montaggio', 'Dopo non bastano per una cassa'])
    await point(page, 6, 7)
    await beside(page).getByText('1.250 €').waitFor()
    await page.mouse.click(cell(6, 7).x, cell(6, 7).y)
    await placing(page).waitFor({ state: 'detached' })
    await balance(page, '250 €')
  }, NEW)
})

test('SC-41: accanto alla sagoma si legge solo il prezzo con la spunta, oppure perché lì non si può; la scritta le sta di fianco, senza coprirla', async () => {
  await inShop(async (page) => {
    await take(page, 'Scaffale a parete grande')
    for (const [col, row, wanted, sign] of [[6, 8, '380 €', 'lucide-check'], [9, 9, 'Qui c’è già: Cassa 1', 'lucide-x'], [14, 5, 'Va in sala', 'lucide-x'], [6, 12, 'Va in sala', 'lucide-x'], [6, 7, '380 €', 'lucide-check']] as const) {
      await point(page, col, row)
      await beside(page).getByText(wanted, { exact: true }).waitFor()
      assert.deepEqual(await lines(beside(page)), [wanted])
      assert.equal(await beside(page).locator(`svg.${sign}`).count(), 1, wanted)
      // la sagoma è larga due caselle: la scritta comincia appena dopo il suo angolo in basso a destra
      const box = await where(beside(page)), corner = { x: cell(col + 1, row).x + 21, y: cell(col, row).y + 21 }
      assert.ok(Math.abs(box.x - corner.x - 18) < 3 && Math.abs(box.y - corner.y - 18) < 3, `${wanted}: ${JSON.stringify({ corner, box })}`)
    }
  }, 'rules=real&game=full-plan')
})

test('SC-41: il motivo si legge tutto anche al bordo della finestra, quando la sagoma ne è già uscita', async () => {
  await inShop(async (page) => {
    await take(page, 'Gondola doppia piccola')
    for (const [x, y] of [[1270, 200], [1250, 300], [1220, 300], [1270, 640], [5, 300], [600, 60]] as const) {
      await page.mouse.move(x - 5, y - 5)
      await page.mouse.move(x, y)
      await beside(page).getByText('Questo terreno non è tuo').waitFor()
      const { x: left, y: top, width, height } = await where(beside(page))
      assert.ok(left >= 8 && top >= 8 && left + width <= 1272 && top + height <= 712, JSON.stringify({ x, y, left, top, right: left + width, bottom: top + height }))
    }
    // finché può sta di fianco alla sagoma: se a destra non c'è posto, a sinistra del suo angolo
    await point(page, 23, 6)
    await beside(page).getByText('Va in sala').waitFor()
    const { x, width } = await where(beside(page)), corner = cell(24, 6).x + 21
    assert.ok(Math.abs(corner - 18 - x - width) < 3, JSON.stringify({ corner, right: x + width }))
  }, NEW)
})

test('SC-42: un clic compra un arredo solo, e poi la mano è vuota; nemmeno un doppio clic ne compra due', async () => {
  await inShop(async (page) => {
    await take(page, 'Cassa compatta')
    const { x, y } = await point(page, 9, 9)
    await beside(page).getByText('600 €').waitFor()
    await page.mouse.dblclick(x, y)
    await placing(page).waitFor({ state: 'detached' })
    await page.waitForTimeout(300)
    await balance(page, '900 €')
    // un altro clic, altrove, non compra niente
    await point(page, 9, 5)
    await page.mouse.click(cell(9, 5).x, cell(9, 5).y)
    await page.waitForTimeout(300)
    await balance(page, '900 €')
    assert.equal(await placing(page).count(), 0)
  }, NEW)
})

test('SC-42: tenendo Maiusc ne resta in mano un altro uguale, e la barra dice quanto resta dopo il prossimo clic', async () => {
  await inShop(async (page) => {
    await take(page, 'Cassa compatta')
    await point(page, 9, 9)
    await beside(page).getByText('600 €').waitFor()
    const cost = placing(page).locator('p').nth(1), read = async () => (await lines(cost))[0]
    // il tasto è scritto nella barra, e finché è giù si accende: se no, chi non lo sa fa tre clic per ogni scaffale uguale
    const key = placing(page).getByText('Maiusc').locator('..'), look = () => key.evaluate((node) => getComputedStyle(node).color), quiet = await look(), wide = await where(placing(page))
    await page.keyboard.down('Shift')
    assert.equal(await read(), 'Ne compri un altro: 600 €, restano 900 €')
    await page.waitForTimeout(300)
    assert.notEqual(await look(), quiet)
    // la barra non si allarga: i tasti restano sotto il puntatore
    assert.deepEqual(await where(placing(page)), wide)
    await page.keyboard.up('Shift')
    assert.equal(await read(), '600 €, restano 900 €')
    await page.keyboard.down('Shift')
    await page.mouse.click(cell(9, 9).x, cell(9, 9).y)
    // comprato uno, il conto è quello del secondo: il numero di prima è diventato il saldo
    await cost.getByText('Ne compri un altro: 600 €, restano 300 €').waitFor()
    await balance(page, '900 €')
    await page.keyboard.up('Shift')
    assert.equal(await read(), '600 €, restano 300 €')
    // senza Maiusc è l'ultimo
    await point(page, 9, 5)
    await beside(page).getByText('600 €').waitFor()
    await page.mouse.click(cell(9, 5).x, cell(9, 5).y)
    await placing(page).waitFor({ state: 'detached' })
    await balance(page, '300 €')
  }, NEW)
})

test('SC-42: dove la sagoma è rossa un clic non compra, e l’arredo resta in mano', async () => {
  await inShop(async (page) => {
    await take(page, 'Cassa compatta')
    const { x, y } = await point(page, 6, 12)
    await beside(page).getByText('Va in sala').waitFor()
    await page.mouse.click(x, y)
    await page.waitForTimeout(300)
    await balance(page, '1.500 €')
    assert.equal(await placing(page).count(), 1)
  }, NEW)
})

test('SC-39: un rifiuto si legge dove si è cliccato, e dopo quattro secondi veri se ne va', async () => {
  await inShop(async (page) => {
    // le regole finte non mandano il proprietario sopra uno scaffale
    const { x, y } = await point(page, 2, 2)
    await page.mouse.click(x, y, { button: 'right' })
    const refusal = page.getByRole('alert').filter({ hasText: 'Non' })
    await refusal.waitFor()
    const since = Date.now(), box = await where(refusal)
    assert.ok(Math.abs(box.x - x - 18) < 3 && Math.abs(box.y - y - 18) < 3, JSON.stringify({ x, y, box }))
    await refusal.waitFor({ state: 'detached' })
    const stayed = Date.now() - since
    assert.ok(stayed > 3_500 && stayed < 5_000, `è rimasto ${stayed} ms`)
    // se intanto si è aperto il tablet non ci finisce sopra: la risposta arriva un decimo di secondo dopo il clic
    await page.mouse.click(x, y, { button: 'right' })
    await page.keyboard.press('1')
    await tablet(page).waitFor()
    await page.waitForTimeout(500)
    assert.equal(await refusal.count(), 0)
  })
})

test('i numeri di SC-E1: la cassa costa 600 € e arriva tra 2 ore, poi lo scaffale ne lascia 750 e arriva tra 1 ora', async () => {
  await inShop(async (page) => {
    await balance(page, '1.500 €')
    assert.equal(await page.getByText('Premi Spazio per cominciare').isVisible(), true)
    await button(page, 'Costruisci').click()
    await tablet(page).getByRole('button', { name: 'Casse', exact: true }).click()
    const boxes = tablet(page).getByRole('listitem')
    assert.deepEqual([await boxes.count(), await lines(boxes.first())], [1, ['Cassa compatta', 'una fila', '600 €', 'Compra']])
    await boxes.first().getByRole('button', { name: 'Compra' }).click()
    for (const [name, col, row, wanted, left] of [['Cassa 1', 9, 9, '900 €', 'Arriva tra 2 ore'], ['Scaffale a parete piccolo 1', 2, 2, '750 €', 'Arriva tra 1 ora']] as const) {
      if (name !== 'Cassa 1') {
        await button(page, 'Costruisci').click()
        await tablet(page).getByRole('button', { name: 'Tutto', exact: true }).click()
        await tablet(page).getByRole('listitem').first().getByRole('button', { name: 'Compra' }).click()
      }
      const { x, y } = await point(page, col, row)
      await beside(page).locator('svg.lucide-check').waitFor()
      await page.mouse.click(x, y)
      await placing(page).waitFor({ state: 'detached' })
      await balance(page, wanted)
      // la sagoma è sul pavimento: cliccandola si apre la sua scheda
      await beside(page).getByText(`${name} · in arrivo`).waitFor()
      await page.mouse.click(x, y)
      await card(page, name).getByText(left, { exact: true }).waitFor()
    }
  }, NEW)
})

test('SC-43: «Sposta» usa la stessa barra, con scritto «Gratis»: vale per ciò che è in viaggio, per un pacco e per un arredo montato; con Esc resta dov’era', async () => {
  const open = async (page: Page, name: string, col: number, row: number): Promise<void> => {
    const { x, y } = await point(page, col, row)
    await page.mouse.click(x, y)
    await card(page, name).waitFor()
  }
  const move = async (page: Page, name: string, from: readonly [number, number], to: readonly [number, number]): Promise<void> => {
    await open(page, name, ...from)
    await button(page, 'Sposta').click()
    await placing(page).getByText('Gratis', { exact: true }).waitFor()
    assert.equal(await card(page, name).count(), 0)
    // è uno solo: Maiusc non c'è
    assert.deepEqual((await lines(placing(page))).slice(1), ['Gratis', 'R', 'Ruota', 'G', 'Griglia', 'Esc', 'Annulla'])
    const { x, y } = await point(page, ...to)
    await page.mouse.move(x, y)
    await page.mouse.click(x, y)
    await placing(page).waitFor({ state: 'detached' })
    await open(page, name, ...to)
    await page.keyboard.press('Escape')
  }
  await inShop(async (page) => {
    const before = await page.locator('header').first().getByText(/€$/).innerText()
    await move(page, 'Cassa 1', [9, 9], [9, 6])
    await move(page, 'Scaffale a parete piccolo 1', [2, 2], [7, 2])
    await balance(page, before)
    // con Esc non cambia niente (CO-67)
    await open(page, 'Scaffale a parete piccolo 1', 7, 2)
    await button(page, 'Sposta').click()
    const { x, y } = await point(page, 5, 2)
    await page.mouse.move(x, y)
    await page.keyboard.press('Escape')
    await placing(page).waitFor({ state: 'detached' })
    await open(page, 'Scaffale a parete piccolo 1', 7, 2)
  }, 'rules=real&game=first-furniture')
  await inShop((page) => move(page, 'Scaffale a parete piccolo 1', [2, 2], [7, 2]), 'rules=real&game=first-delivery')
})
