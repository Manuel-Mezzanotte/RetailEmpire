// Le schede di ciò che si sceglie nel negozio (capitolo 8, SC-02, SC-54…SC-61). Con le regole vere, sulla mappa piatta; con quelle finte ciò che
// alle vere manca ancora.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import type { Locator, Page } from 'playwright-core'
import { BAGS, DELIVERY, FIRST, FRIDGE, FULL, list, openCard } from './cards-tools'
import { chosen, resize, tabTo, where, whereStill } from './looking'
import { button, cell, inShop, lines, point, tablet, take } from './shop-page'
import { card, SMALLEST } from './states'

const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')
/** Un ripiano nella scheda aperta, dal suo numero. */
const shelf = (page: Page, number: number): Locator => card(page).locator(`li[value="${number}"]`)
/** I ripiani gialli. */
const yellow = (page: Page): Promise<number[]> => card(page).locator('li[value]:has([aria-pressed="true"])').evaluateAll((all) => all.map((one) => (one as HTMLLIElement).value))
/** Il tasto giallo: «Tutto», una porta, un lato. Con un ripiano solo non ce n'è nessuno. */
const key = (page: Page): Promise<string[]> => card(page).getByRole('group', { name: 'Quali ripiani' }).locator('[aria-pressed="true"]').allInnerTexts()
/** Di che cosa parlano i pulsanti: la riga sotto i ripiani, dal nome fino al pulsante blu. */
const about = async (page: Page): Promise<string[]> => {
  const read = await lines(card(page)), { length } = await card(page).locator('li[value]').allInnerTexts()
  const last = (await lines(shelf(page, length))).at(-1)
  return read.slice(read.lastIndexOf(last ?? '') + 1, read.findIndex((line) => line === 'Rifornisci' || line === 'Metti un prodotto' || line.startsWith('Ci stai già')))
}
/** Un ripiano come lo sente chi legge ad alta voce: prodotto, dove sta, quanti ce ne sono, se è finito, che cosa verrà dopo. */
const heard = (page: Page, number: number): Promise<string | null> => shelf(page, number).getByRole('button').getAttribute('aria-label')
/** Una cosa sta tutta sotto un'altra. */
const goDown = (things: readonly { readonly y: number; readonly height: number }[]): void => things.slice(1).forEach((thing, at) => assert.ok(things[at].y + things[at].height <= thing.y, JSON.stringify({ at, things })))
/** Aspetta di leggere questo: il prezzo di un altro prodotto arriva un attimo dopo il suo nome. */
async function becomes(read: () => Promise<unknown>, wanted: unknown, why?: string): Promise<void> {
  for (const start = Date.now(); Date.now() - start < 3_000 && !isDeepStrictEqual(await read(), wanted);) await new Promise((done) => setTimeout(done, 25))
  assert.deepEqual(await read(), wanted, why)
}
/** Sceglie un prodotto nell'elenco, e aspetta che torni la scheda. */
const assign = async (page: Page, product: string | RegExp, open = 'Cambia prodotto'): Promise<void> => {
  await button(page, open).click()
  await list(page).getByRole('button', { name: product }).click()
  await list(page).waitFor({ state: 'detached' })
}
/** Il rosso di ciò che manca (STILE-E.md). */
const LOSS = 'rgb(207, 47, 59)'
/** Ciò che si legge di una cassa finché non è venuto nessuno, con tante buste (SC-59). */
const nobody = (bags: string): string[] => ['Cassa 1', 'Nessuno in fila', ...(bags === '0' ? ['Mancano le buste', '!!'] : []), bags, 'su 500', '0', 'Scontrini oggi']
/** I dieci ripiani del frigo pieno. */
const SHELVES = ['8/8', '8/8', '8/8', '3/8', '0/8', '14/20', '20/20', '0/25', '6/20', '20/20']

test('SC-02: il tablet sta al centro e lascia vedere il negozio intorno; la scheda sta a destra, sotto la barra in alto, alta quanto serve', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Cassa 1', 9, 9)
    const small = await whereStill(card(page))
    // larga 432 in ogni finestra (SC-170); la barra in alto è alta 44
    assert.equal(small.width, 432)
    assert.ok(small.x + small.width > 1260 && small.x + small.width < 1270 && small.y > 44 && small.y < 64, JSON.stringify(small))
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    const tall = await whereStill(card(page))
    assert.deepEqual([tall.x, tall.y, tall.width], [small.x, small.y, small.width])
    assert.ok(tall.height > small.height + 80 && tall.y + tall.height < 720, JSON.stringify({ small, tall }))
    await page.keyboard.press('1')
    // tutta la finestra, meno 28 sopra, 24 ai lati e 34 sotto (SC-170)
    assert.deepEqual(await whereStill(tablet(page)), { x: 24, y: 28, width: 1232, height: 658 })
  }, FULL)
})

test('SC-54: in una scheda si legge sempre nello stesso ordine: nome e mirino, che cosa c’è dentro, il pulsante blu, gli altri, in fondo quanto si è pagato e «Vendi»; e ciò che non esiste non c’è', async () => {
  await inShop(async (page) => {
    // il latte è pieno, e per riportarlo indietro non c'è posto: i due motivi sono scritti, ognuno al suo posto (SC-10)
    assert.deepEqual(await openCard(page, 'Frigorifero a due porte 1', 8, 2), [
      'Frigorifero a due porte 1', 'Tutto', 'Porta sinistra', 'Porta destra', ...SHELVES, 'Latte fresco', '1,60 €',
      'Rifornisci', 'È già tutto pieno', 'Cambia', 'Riporta', 'Sposta', 'Non c’è posto per 4 pezzi', 'Vendi',
    ])
    await whereStill(card(page))
    const all = await where(card(page)), [name, find, keys, shelves, title, restock, change, back, move, sell] = await Promise.all([
      card(page).getByRole('heading'), button(page, 'Porta la vista qui'), card(page).getByRole('group', { name: 'Quali ripiani' }), shelf(page, 1), button(page, /^Latte fresco \d/), button(page, 'Rifornisci'),
      button(page, 'Cambia prodotto'), button(page, 'Riporta in magazzino'), button(page, 'Sposta'), button(page, 'Vendi'),
    ].map(where))
    assert.ok(Math.abs(name.y + name.height / 2 - find.y - find.height / 2) < 2 && find.x > name.x, 'il mirino non è sulla riga del nome')
    goDown([name, keys, shelves, title, restock, change, sell])
    // gli altri tre stanno in fila, larghi uguali; «Vendi» sta da solo in fondo a destra, lontano da quelli che si premono spesso
    assert.deepEqual([back.y, move.y, Math.round(back.width), Math.round(move.width)], [change.y, change.y, Math.round(change.width), Math.round(change.width)])
    assert.ok(change.x < back.x && back.x < move.x && all.x + all.width - sell.x - sell.width < 20 && sell.x > all.x + all.width / 2, JSON.stringify({ all, sell }))
    // una cassa ha un ripiano solo, quello delle sue buste (ME-112): non c'è niente da scegliere, e un altro prodotto non glielo si dà
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), [...nobody('500'), 'Servi', 'Rifornisci', 'Sposta', 'Pagato 600 €', 'Vendi'])
    // di un ripiano solo ci sono l'immagine, il prezzo, quanti pezzi ha e quanti ce ne sono in magazzino
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 1', 2, 2), [
      'Scaffale a parete piccolo 1', 'Couscous', '2,60 €', '24', 'su 30', '0', 'in magazzino',
      'Rifornisci', 'Couscous: non c’è niente da portare', 'Cambia prodotto', 'Riporta in magazzino', 'Sposta', 'Pagato 150 €', 'Vendi',
    ])
  }, FULL)
  await inShop(async (page) => {
    // un pacco da montare non ha ancora ripiani: quell'elenco non c'è, nemmeno vuoto
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    assert.equal(await card(page).getByRole('list').count(), 0)
  }, FIRST)
  await inShop(async (page) => {
    // senza un prodotto non c'è niente da rifornire, né da riportare
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 1', 2, 2), ['Scaffale a parete piccolo 1', 'Nessun prodotto', 'Metti un prodotto', 'Sposta', 'Pagato 150 €', 'Vendi'])
  }, FRIDGE)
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

test('SC-56: che cosa succede lo dicono immagini e numeri: ciò che è finito è uno zero rosso, e se va tutto bene non si legge niente', async () => {
  const red = (page: Page): Promise<string[]> => card(page).locator('b').evaluateAll((all, loss) => all.filter((one) => getComputedStyle(one).color === loss).map((one) => one.closest('li')?.value + ' ' + one.textContent), LOSS)
  await inShop(async (page) => {
    // il burro è finito; del latte manca il quinto ripiano, e anche quello è uno zero
    const read = await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    assert.deepEqual([await red(page), read.some((line) => /[.!]$/.test(line))], [['5 0', '8 0'], false])
    // solo il burro però è finito in tutta la sala: chi legge ad alta voce lo sente
    assert.deepEqual([await heard(page, 5), await heard(page, 8)], ['Latte fresco, quinto ripiano a sinistra, 0/8', 'Burro, terzo ripiano a destra, 0/25, Finito in tutta la sala'])
    const fine = await openCard(page, 'Frigorifero a due porte 2', 10, 2)
    assert.deepEqual([await red(page), fine.some((line) => /[.!]$/.test(line))], [[], false])
  }, FULL)
  // di un arredo con un ripiano solo lo zero è grande, su un fondo rosa
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await assign(page, /^Riso/, 'Metti un prodotto')
    const zero = card(page).locator('b', { hasText: /^0$/ }).first(), [color, under] = await zero.evaluate((node) => [getComputedStyle(node).color, getComputedStyle(node.closest('div')?.parentElement?.querySelector('[data-picture]') ?? node).backgroundColor])
    await becomes(async () => [(await lines(card(page))).slice(1, 5), color], [['Riso', '3,00 €', '0', 'su 30'], LOSS])
    const [r, g, b] = (under.match(/[\d.]+/g) ?? []).map(Number)
    assert.ok(r > g + 10 && r > b + 5, `il fondo non è rosa: ${under}`)
  }, FRIDGE)
})

test('SC-59: la scheda cambia da sola: la cassa in viaggio dice fra quanto arriva, e quando arriva la stessa scheda dice che è da montare', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 1', 2, 2), ['Scaffale a parete piccolo 1', 'Da montare: 15 minuti.', 'Monta', 'Sposta', 'Pagato 150 €', 'Vendi'])
    // in viaggio non si vende (CO-74), e il motivo prende il posto di quanto si è pagato
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), ['Cassa 1', 'Arriva tra 2 minuti', 'Sposta', 'È ancora in viaggio', 'Vendi'])
    // due minuti di gioco sono due secondi
    await page.keyboard.press('Space')
    await card(page).getByText('Arriva tra 1 minuto', { exact: true }).waitFor()
    await card(page).getByText('Da montare: 30 minuti.', { exact: true }).waitFor()
    await page.keyboard.press('Space')
    assert.deepEqual(await lines(card(page)), ['Cassa 1', 'Da montare: 30 minuti.', 'Monta', 'Sposta', 'Pagato 600 €', 'Vendi'])
  }, FIRST)
})

test('SC-57: chi se ne occupa si legge al posto del pulsante: per ora solo tu, sia per un pacco da montare sia per la merce che manca', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await button(page, 'Monta').click()
    await card(page).getByText('Lo stai già montando.').waitFor()
    assert.deepEqual(await lines(card(page)), ['Scaffale a parete piccolo 1', 'Da montare: 15 minuti.', 'Lo stai già montando.', 'Sposta', 'Pagato 150 €', 'Vendi'])
    // nella scheda di un altro pacco invece non c'è: di quello non se ne occupa nessuno
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 2', 3, 2), ['Scaffale a parete piccolo 2', 'Da montare: 15 minuti.', 'Monta', 'Sposta', 'Pagato 150 €', 'Vendi'])
  }, FIRST)
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    // lo stesso vale per la merce, qualunque ripiano si scelga: nella scheda il lavoro è uno solo
    for (const choose of [shelf(page, 3).getByRole('button'), button(page, 'Tutto')]) {
      await choose.click()
      assert.deepEqual((await lines(card(page))).slice(-6), ['Ci stai già portando la merce.', 'Cambia', 'Riporta', 'Sposta', 'Pagato 1.250 €', 'Vendi'])
    }
  }, 'show=full')
})

test('SC-58: con un clic su «Monta», o con Invio, parte il proprietario; se lo si manda altrove il lavoro fatto resta, e si riprende da lì', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    const before = await whereStill(card(page)), coming = card(page).getByText('Lo stai già montando.')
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
    const [, left] = await lines(card(page)), clock = page.locator('header').first().getByText(/ \d\d:\d\d$/), at = await clock.innerText()
    assert.match(left, /^Da montare: 1[23] minuti\.$/)
    // fermo, i minuti non calano più: ne passano due di gioco
    for (let looks = 0; looks < 100 && minutes(await clock.innerText()) < minutes(at) + 2; looks++) await page.waitForTimeout(50)
    assert.ok(minutes(await clock.innerText()) >= minutes(at) + 2, 'il tempo non passa')
    assert.equal((await lines(card(page)))[1], left)
    await page.keyboard.press('Enter')
    await coming.waitFor()
    assert.equal((await lines(card(page)))[1], left)
    await card(page).getByText('Da montare: 11 minuti.').waitFor()
  }, FIRST)
})
/** L'ora della barra in alto, «Lunedì 08:58», in minuti. */
const minutes = (time: string): number => time.slice(-5).split(':').map(Number).reduce((hours, rest) => hours * 60 + rest)

test('SC-36: cliccando un ripiano la scheda si apre su quello: è lo stesso che si legge accanto al puntatore', async () => {
  await inShop(async (page) => {
    // il frigorifero 1 sta alle caselle 8 e 9, e la mappa ne disegna i ripiani in due file da cinque, una per porta
    const left = cell(8, 2).x - 21, top = cell(8, 2).y - 21
    for (const [number, product, units] of [[1, 'Latte fresco', '8 su 8'], [4, 'Latte fresco', '3 su 8'], [8, 'Burro', '0 su 25'], [10, 'Panna', '20 su 20']] as const) {
      const x = left + ((number - 1) % 5 + 0.5) * (84 / 5), y = top + (number > 5 ? 0.75 : 0.25) * 42
      await page.mouse.move(x + 3, y)
      await page.mouse.move(x, y)
      await beside(page).getByText(`Frigorifero a due porte 1 · ${product} ${units}`).waitFor()
      await page.mouse.click(x, y)
      await card(page).locator(`li[value="${number}"] button[aria-pressed="true"]`).waitFor()
      assert.deepEqual([await yellow(page), await key(page), (await about(page))[0], await lines(shelf(page, number))], [[number], [], product, [units.replace(' su ', '/')]])
    }
  }, FULL)
})

test('SC-172: se la finestra è bassa scorrono i ripiani e non i pulsanti: quello di cui si parla si vede subito, e tornando da un elenco si ritrova il punto dov’era', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await resize(page, SMALLEST)
    const scrolling = card(page).locator('.scrolls'), scrolled = (): Promise<number> => scrolling.evaluate((node) => node.scrollTop)
    // dalla pagina della panna si torna al frigo, già sul suo ripiano, l'ultimo: dall'inizio non si vedrebbe tutto
    await shelf(page, 10).getByRole('button').click()
    await button(page, /^Panna \d/).click()
    await tablet(page, 'Prodotti').getByRole('button', { name: /^Frigorifero a due porte 1/ }).click()
    await card(page).locator('li[value="10"] button[aria-pressed="true"]').waitFor()
    const its = await whereStill(shelf(page, 10)), view = await where(scrolling)
    assert.ok(await scrolled() > 0 && its.y >= view.y && its.y + its.height <= view.y + view.height + 2, JSON.stringify({ its, view }))
    // i pulsanti restano in vista, tutti
    assert.ok((await where(button(page, 'Vendi'))).y > view.y + view.height)
    // chi poi scorre da sé, dopo un elenco ritrova il suo punto
    await scrolling.evaluate((node) => node.scrollTo(0, 7))
    await button(page, 'Cambia prodotto').click()
    await list(page).waitFor()
    // scorre una cosa sola, l'elenco: con la rotella se ne vede il fondo, e la domanda resta in vista
    const asked = await whereStill(card(page).getByRole('heading', { name: 'Che cosa ci metti?' })), all = await where(card(page))
    const { x, y } = await where(list(page).getByRole('listitem').first())
    await page.mouse.move(x + 20, y + 40)
    await page.mouse.wheel(0, 5_000)
    const last = button(page, 'Non adatti qui')
    await page.waitForFunction(({ last, bottom }) => (last?.getBoundingClientRect().bottom ?? Infinity) < bottom, { last: await last.elementHandle(), bottom: all.y + all.height })
    assert.deepEqual(await where(card(page).getByRole('heading', { name: 'Che cosa ci metti?' })), asked)
    await page.keyboard.press('Escape')
    await list(page).waitFor({ state: 'detached' })
    assert.equal(await scrolled(), 7)
  }, FULL)
})

test('SC-60: i ripiani sono disegnati al loro posto: una colonna per ogni porta, e di una gondola si vedono i due lati', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await whereStill(card(page))
    const at = await Promise.all(Array.from({ length: 10 }, (_, index) => where(shelf(page, index + 1))))
    for (let row = 0; row < 5; row++) {
      const [one, other] = [at[row], at[row + 5]]
      assert.ok(Math.abs(one.y - other.y) < 1 && one.x === at[0].x && other.x === at[5].x && one.x + one.width <= other.x, JSON.stringify({ row, one, other }))
      assert.ok(row === 0 || one.y >= at[row - 1].y + at[row - 1].height, `la riga ${row + 1} non sta sotto quella prima`)
    }
    // ciò che non è scritto lo sente chi legge ad alta voce, ed è ciò che si vede nell'immagine
    assert.deepEqual([await heard(page, 1), await heard(page, 6), await heard(page, 10)], ['Latte fresco, primo ripiano a sinistra, 8/8', 'Yogurt, primo ripiano a destra, 14/20', 'Panna, quinto ripiano a destra, 20/20'])

    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    goDown(await Promise.all([shelf(page, 1), shelf(page, 2)].map(where)))
    assert.deepEqual([await lines(shelf(page, 1)), await lines(shelf(page, 2))], [['Spaghetti', '35 su 35'], ['Penne', '30 su 35']])
    // di porte non ne ha: non se ne parla
    assert.deepEqual(await card(page).getByRole('group', { name: 'Quali ripiani' }).getByRole('button').allInnerTexts(), ['Tutto', 'Davanti', 'Dietro'])
  }, FULL)
})

test('SC-60: si sceglie un ripiano, una porta intera o «Tutto», e sotto si legge che cosa si è scelto e che cosa si può fare; un clic nel negozio vale più di prima', async () => {
  await inShop(async (page) => {
    // davanti è pieno e dietro no: il motivo è scritto dentro il pulsante solo quando serve (SC-10)
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    for (const [choose, says, pressed, can] of [
      [shelf(page, 1).getByRole('button'), ['Spaghetti', '1,40 €'], ['Davanti'], false], [shelf(page, 2).getByRole('button'), ['Penne', '1,10 €'], ['Dietro'], true], [button(page, 'Tutto'), ['Tutti i ripiani'], ['Tutto'], true],
      [button(page, 'Davanti'), ['Spaghetti', '1,40 €'], ['Davanti'], false],
    ] as const) {
      await choose.click()
      await becomes(async () => [await about(page), await key(page), await button(page, 'Rifornisci').isEnabled(), await card(page).getByText('È già tutto pieno').count()], [says, pressed, can, can ? 0 : 1])
    }
    // cliccando di nuovo il ripiano già scelto si torna a tutto
    await shelf(page, 1).getByRole('button').click()
    assert.deepEqual([await key(page), await yellow(page)], [['Tutto'], []])
  }, FULL)
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    // una porta di un prodotto solo ne dice il nome e il prezzo; una mista dice quale porta è
    for (const [name, says, its] of [['Porta destra', ['Porta destra'], [6, 7, 8, 9, 10]], ['Tutto', ['Tutti i ripiani'], []], ['Porta sinistra', ['Latte fresco', '5 ripiani scelti', '1,60 €'], [1, 2, 3, 4, 5]]] as const) {
      await button(page, name).click()
      await becomes(async () => [await key(page), await about(page), await yellow(page)], [[name], says, its], name)
    }
    for (const [number, says] of [[8, ['Burro', '3,10 €']], [3, ['Latte fresco', '1,60 €']], [10, ['Panna', '1,90 €']]] as const) {
      await shelf(page, number).getByRole('button').click()
      await becomes(async () => [await yellow(page), await key(page), await about(page)], [[number], [], says], String(number))
    }
    // il prodotto scelto è una tessera, e con «Tutto» la sua riga è alta uguale: il pulsante blu resta dov'è
    const blue = button(page, 'Rifornisci'), before = await where(blue)
    await button(page, 'Tutto').click()
    await becomes(() => about(page), ['Tutti i ripiani'])
    assert.equal((await where(blue)).y, before.y)
    // cliccando nel negozio lo stesso ripiano di prima, la scheda torna su quello
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await card(page).locator('li[value="2"] [aria-pressed="true"]').waitFor()
    assert.deepEqual(await yellow(page), [2])
  }, FULL)
})

test('SC-E2: cliccando un prodotto finito sono già scelti tutti i suoi ripiani: ordinarlo sono tre clic, rifornirlo due, e mentre si riempiono la scelta non cambia', async () => {
  await inShop(async (page) => {
    /** Clicca l'ottavo ripiano del frigo: il burro, l'unico prodotto finito. */
    const openEmpty = (): Promise<string[]> => openCard(page, 'Frigorifero a due porte 1', 8.5, 2.25)
    const both = async (): Promise<unknown[]> => [await about(page), await yellow(page)]
    await openEmpty()
    // di ripiani ne ha uno solo: è quello
    await becomes(both, [['Burro', '3,10 €'], [8]])
    await shelf(page, 5).getByRole('button').click()
    await assign(page, /^Burro/)
    // scelto dalla scheda, un ripiano resta uno
    await becomes(both, [['Burro', '3,10 €'], [5]])
    await page.keyboard.press('Escape')
    await openEmpty()
    const two = [['Burro', '2 ripiani scelti', '3,10 €'], [5, 8]]
    await becomes(both, two)
    assert.equal(await button(page, 'Rifornisci').isEnabled(), false)
    // il secondo clic apre il prodotto, il terzo lo mette nel carrello
    await button(page, 'Burro').first().click()
    // il primo «Ordina» è la sezione del tablet
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Ordina', exact: true }).nth(1).click()
    await button(page, /^Paga /).click()
    await button(page, /^Paga /).waitFor({ state: 'detached' })
    await page.keyboard.press('Escape')
    await tablet(page, 'Prodotti').waitFor({ state: 'detached' })
    await openEmpty()
    await card(page).getByText('Burro: in arrivo alle 10:30').waitFor()
    await page.clock.install()
    await page.keyboard.press('Space')
    /** Fa passare il tempo, due secondi alla volta, finché nella scheda non si legge una cosa. Il burro arriva dopo tre ore e mezza di gioco. */
    const until = async (thing: Locator): Promise<void> => {
      for (let looks = 0; looks < 200 && !await thing.count(); looks++) await page.clock.runFor(2_000)
      assert.equal(await thing.count(), 1)
    }
    await until(card(page).locator('button:not([aria-disabled=true])', { hasText: 'Rifornisci' }))
    await page.keyboard.press('Enter')
    // i pezzi sono arrivati su un ripiano solo, e il burro non è più finito: sono scelti ancora tutti e due
    await until(shelf(page, 5).getByText('20/25'))
    assert.equal(await heard(page, 8), 'Burro, terzo ripiano a destra, 0/25')
    await becomes(both, two)
    // andando alla pagina del burro e tornando, anche
    await button(page, 'Burro').first().click()
    await page.getByRole('button', { name: /^Indietro: / }).click()
    await card(page).waitFor()
    await becomes(both, two)
    // un altro clic nel negozio, adesso che il burro c'è, sceglie quel ripiano solo
    await openEmpty()
    await card(page).locator('li[value="5"] [aria-pressed="false"]').waitFor()
    await becomes(both, [['Burro', '3,10 €'], [8]])
  })
})

test('SC-60: «Rifornisci», o Invio, manda il proprietario: chi se ne occupa si legge subito, i pezzi arrivano, e la scheda non si muove sotto il puntatore', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    assert.equal((await about(page))[0], 'Penne')
    /** Dove sta una cosa, al punto: due scritte di forma diversa possono essere alte un sessantesimo di punto in più, e quello non si vede. */
    const at = async (thing: Locator) => Object.fromEntries(Object.entries(await whereStill(thing)).map(([name, points]) => [name, Math.round(points)]))
    const before = await at(card(page)), pressing = await at(button(page, 'Rifornisci')), next = await at(button(page, 'Cambia prodotto')), coming = card(page).getByText('Ci stai già portando la merce.')
    await page.keyboard.press('Enter')
    await coming.waitFor()
    // la riga prende il posto del pulsante, ed è alta come lui (SC-57)
    assert.deepEqual([await button(page, 'Rifornisci').count(), await at(card(page).locator('.tile').filter({ hasText: 'Ci stai già portando la merce.' }))], [0, pressing])
    assert.deepEqual([await at(card(page)), await at(button(page, 'Cambia prodotto'))], [before, next])
    await page.keyboard.press('Space')
    // le penne sono in fondo al magazzino: a piedi sono una dozzina di minuti di gioco, cioè di secondi
    await shelf(page, 2).getByText('35 su 35').waitFor({ timeout: 40_000 })
    await card(page).getByText('È già tutto pieno').waitFor()
    await coming.waitFor({ state: 'detached' })
    assert.equal(await button(page, 'Rifornisci').isEnabled(), false)
    assert.deepEqual([await at(card(page)), await at(button(page, 'Rifornisci')), await at(button(page, 'Cambia prodotto'))], [before, pressing, next], 'la scheda si è mossa da sola')
  }, FULL)
})

test('SC-59 e ME-39: di un arredo da deposito si leggono i moduli, con prodotto, pezzi e se sono di un prodotto solo; si assegnano e si liberano, e la merce resta dov’è', async () => {
  await inShop(async (page) => {
    const rest = ['Cambia prodotto', 'Sposta', 'Pagato 260 €', 'Vendi']
    // si è cliccato un modulo: sotto c'è la riga del suo prodotto (SC-60). Liberi, ma con della merce: ce l'ha messa una consegna. Da rifornire e da riportare indietro non c'è niente
    assert.deepEqual(await openCard(page, 'Scaffale industriale piccolo 1', 16, 2), ['Scaffale industriale piccolo 1', 'Spaghetti', '60 su 100', 'Penne', '72 su 100', 'Spaghetti', '1,40 €', ...rest])
    await button(page, 'Cambia prodotto').click()
    await list(page).waitFor()
    // libero lo è già: non c'è niente da togliere
    assert.equal(await button(page, 'Nessun prodotto').count(), 0)
    await list(page).getByRole('button', { name: /^Spaghetti/ }).click()
    await list(page).waitFor({ state: 'detached' })
    assert.deepEqual(await lines(card(page)), ['Scaffale industriale piccolo 1', 'Spaghetti', '60 su 100', 'Solo questo', 'Penne', '72 su 100', 'Spaghetti', '1,40 €', ...rest])
    assert.equal(await heard(page, 1), 'Spaghetti, primo modulo, 60/100, Solo questo')
    // con tutti e due: ciò che c'è resta, e si legge che cosa ci andrà dopo
    await shelf(page, 1).getByRole('button').click()
    assert.deepEqual(await yellow(page), [])
    await assign(page, /^Riso/)
    assert.deepEqual(await lines(card(page)), ['Scaffale industriale piccolo 1', 'Spaghetti', '60 su 100', 'Poi solo Riso', 'Penne', '72 su 100', 'Poi solo Riso', ...rest])
    assert.equal(await heard(page, 2), 'Penne, secondo modulo, 72/100, Poi solo Riso')
    // si liberano con «Nessun prodotto»
    await assign(page, 'Nessun prodotto')
    assert.deepEqual(await lines(card(page)), ['Scaffale industriale piccolo 1', 'Spaghetti', '60 su 100', 'Penne', '72 su 100', ...rest])
  }, FULL)
  await inShop(async (page) => {
    // vuoti: ognuno apre l'elenco per sé, e un pulsante che dica la stessa cosa non c'è
    assert.deepEqual(await openCard(page, 'Scaffale industriale piccolo 1', 16, 2), ['Scaffale industriale piccolo 1', 'Metti un prodotto', 'Metti un prodotto', '4 colli allo scarico', 'Porta in magazzino', 'Sposta', 'Pagato 260 €', 'Vendi'])
    await button(page, 'Metti un prodotto, secondo modulo').click()
    await list(page).waitFor()
    assert.equal((await lines(card(page)))[1], 'Nessun prodotto, secondo modulo')
  }, DELIVERY)
})

test('ME-112 e SC-59: una cassa dice quante buste ha; la loro immagine porta a dove si ordinano, «Rifornisci» gliele fa portare, e se nel retro non ce ne sono è spento e lo dice', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), [...nobody('100'), 'Servi', 'Rifornisci', 'Sposta', 'Pagato 600 €', 'Vendi'])
    // qui il pulsante è piccolo: il motivo si legge fermandoci il mouse, e chi legge ad alta voce lo sente (SC-10)
    const restock = card(page).getByRole('button', { name: /^Rifornisci/ })
    assert.deepEqual([await restock.isEnabled(), await restock.getAttribute('title')], [false, 'Buste di carta: non c’è niente da portare'])
    // un ripiano già loro: non gli si dà un prodotto e non si svuota
    for (const name of ['Cambia prodotto', 'Metti un prodotto', 'Riporta in magazzino']) assert.equal(await button(page, name).count(), 0)
    await button(page, 'Buste di carta').click()
    await tablet(page, 'Prodotti').getByRole('heading', { name: 'Buste di carta', exact: true }).waitFor()
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Ordina', exact: true }).nth(1).waitFor()
    await button(page, 'Indietro: Cassa 1').click()
    await card(page).getByText('100', { exact: true }).waitFor()
  }, FRIDGE)
  await inShop(async (page) => {
    // senza buste il pulsante blu è «Rifornisci»
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), [...nobody('0'), 'Rifornisci', 'Servi', 'Sposta', 'Pagato 600 €', 'Vendi'])
    const all = async () => [await whereStill(card(page)), await where(button(page, 'Buste di carta')), await where(button(page, 'Vendi'))], before = await all()
    await page.keyboard.press('Enter')
    const coming = card(page).getByText('Ci stai già portando le buste.')
    await coming.waitFor()
    assert.deepEqual([await button(page, 'Rifornisci').count(), await all()], [0, before])
    await page.keyboard.press('Space')
    await coming.waitFor({ state: 'detached', timeout: 30_000 })
    // un collo solo, da cento
    assert.deepEqual(await lines(card(page)), [...nobody('100'), 'Servi', 'Rifornisci', 'Sposta', 'Pagato 600 €', 'Vendi'])
  }, BAGS)
})

test('SC-61: «Che cosa ci metti?» prende il posto della scheda: i prodotti adatti con quanti pezzi ci stanno, sempre nello stesso ordine; quanti il negozio ne ha già, se non sono su un ripiano; in fondo ciò che lì non va e perché', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await shelf(page, 8).getByRole('button').click()
    const before = await whereStill(card(page))
    await button(page, 'Cambia prodotto').click()
    await list(page).waitFor()
    // è la stessa scheda, nello stesso posto: niente si mette sopra
    const after = await whereStill(card(page))
    assert.deepEqual([await card(page).count(), await page.getByRole('dialog').count(), after.x, after.y, after.width], [1, 0, before.x, before.y, before.width])
    assert.equal(await card(page).getByText('0/25').count(), 0)
    assert.deepEqual(await lines(card(page)), [
      'Frigorifero a due porte 1', 'Burro, terzo ripiano a destra', 'Che cosa ci metti?',
      'Bevande', 'Acqua naturale', 'fino a 5', 'Acqua frizzante', 'fino a 5', 'Cola', 'fino a 5', 'Aranciata', 'fino a 5', 'Limonata', 'fino a 5', 'Tè freddo', 'fino a 5', 'Succo di mela', 'fino a 8', 'Succo di pera', 'fino a 8', 'Gassosa', 'fino a 5', 'Bevanda energetica', 'fino a 20', 'Birra', 'fino a 20', 'Vino rosso', 'fino a 6', 'Vino bianco', 'fino a 6', 'Spumante', 'fino a 6',
      'Banco frigo',
      'Latte fresco', 'fino a 8', 'Latte senza lattosio', 'fino a 8', 'Yogurt', 'fino a 20', 'Burro', 'fino a 25', 'Panna', 'fino a 20', 'Mozzarella', 'fino a 20', 'Ricotta', '12 in arrivo', 'Uova', 'fino a 8', 'Budino', 'fino a 20',
      'Pasta fresca', 'ne hai 12', '12', 'Nessun prodotto', 'Non adatti qui',
    ])
    // chi legge ad alta voce sente tutto, anche quanti ce ne stanno di ciò che è in arrivo
    assert.deepEqual(await Promise.all([/^Ricotta/, /^Pasta/].map((name) => list(page).getByRole('button', { name }).getAttribute('aria-label'))), ['Ricotta, fino a 16, 12 in arrivo', 'Pasta fresca, fino a 12, ne hai già 12, altri 12 in arrivo'])
    // quello che c'è adesso è segnato; le tessere sono tre per fila, ognuna con la sua immagine
    assert.deepEqual(await list(page).locator('[aria-pressed="true"]').allInnerTexts().then((all) => all.map((text) => text.split('\n')[0])), ['Burro'])
    const items = await Promise.all((await list(page).getByRole('listitem').all()).map(where))
    assert.equal(items.filter(({ y }) => y === items[0].y).length, 3)
    assert.equal(await list(page).locator('li [data-picture]').count(), items.length)
    // i motivi si leggono solo se li si vuole sapere (ME-102)
    await button(page, 'Non adatti qui').click()
    const all = await lines(card(page)), first = all.indexOf('Non adatti qui') + 1
    assert.deepEqual(all.slice(first, first + 2), ['Spaghetti', 'non va al freddo'])
    // chi legge ad alta voce sente il motivo intero
    assert.equal(await list(page).getByText('Qui non si può mettere: Spaghetti').count(), 1)
    // di una cosa che va in un altro posto si può solo leggere: non è un pulsante
    assert.equal(await card(page).getByRole('button', { name: /^Spaghetti/ }).count(), 0)
  }, 'show=full')
  // senza un cartellino non c'è niente da togliere
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    // da rifornire non c'è niente: Invio è di «Metti un prodotto»
    await page.keyboard.press('Enter')
    await list(page).waitFor()
    // con un ripiano solo non c'è niente da distinguere
    assert.equal((await lines(card(page)))[1], 'Che cosa ci metti?')
    assert.equal(await button(page, 'Nessun prodotto').count(), 0)
  }, FRIDGE)
})

test('SC-61, SC-09: «Che cosa ci metti?» è diviso per reparto, nell’ordine del catalogo; la ricerca trova anche ciò che lì non va, con il motivo, e la scheda resta alta uguale', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await shelf(page, 8).getByRole('button').click()
    await button(page, 'Cambia prodotto').click()
    await list(page).waitFor()
    assert.deepEqual(await list(page).getByRole('heading').allInnerTexts(), ['Che cosa ci metti?', 'Bevande', 'Banco frigo'])
    const before = await whereStill(card(page)), names = async (): Promise<string[]> => (await list(page).getByRole('listitem').allInnerTexts()).map((text) => text.split('\n')[0]), all = await names()
    const search = list(page).getByRole('searchbox', { name: 'Cerca un prodotto' })
    await search.fill('  PA ')
    assert.deepEqual([await names(), await list(page).getByRole('heading').allInnerTexts()], [['Panna', 'Pasta fresca', 'Spaghetti', 'Passata', 'Patatine'], ['Che cosa ci metti?', 'Non adatti qui']])
    assert.deepEqual(await whereStill(card(page)), before)
    await search.fill('zzz')
    await list(page).getByText('Non c’è niente con questo nome.').waitFor()
    await button(page, 'Cancella ciò che cerchi').click()
    assert.deepEqual(await names(), all)
    // ciò che si è trovato si sceglie come sempre: con un clic
    await search.fill('ricotta')
    await list(page).getByRole('button', { name: /^Ricotta/ }).click()
    await list(page).waitFor({ state: 'detached' })
  }, 'show=full')
})

test('SC-61: un prodotto scelto vale subito, senza conferma, e si torna alla scheda; i pezzi di prima restano finché non si vendono, e si legge che cosa verrà dopo', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    // il quinto è vuoto: cambia tutto
    await shelf(page, 5).getByRole('button').click()
    await assign(page, /^Burro/)
    await becomes(async () => [await lines(shelf(page, 5)), await about(page)], [['0/25'], ['Burro', '3,10 €']])
    // il decimo è pieno di panna: quella resta in vendita (ME-50)
    await shelf(page, 10).getByRole('button').click()
    await assign(page, /^Yogurt/)
    await becomes(async () => [await heard(page, 10), await about(page)], ['Panna, quinto ripiano a destra, 20/20, poi Yogurt', ['Panna', 'poi Yogurt', '1,90 €']])
    await assign(page, 'Nessun prodotto')
    assert.equal(await heard(page, 10), 'Panna, quinto ripiano a destra, 20/20, poi niente')
    // senza un cartellino non c'è niente da portare (ME-49)
    assert.deepEqual([await button(page, 'Rifornisci').count(), await button(page, 'Metti un prodotto').count()], [0, 1])
    // una porta intera in una volta sola
    await button(page, 'Porta destra').click()
    await assign(page, /^Uova/, 'Cambia prodotto')
    assert.deepEqual(await Promise.all([6, 7, 8, 9, 10].map(async (number) => (await heard(page, number))?.replace(/, \w+ ripiano a destra/, ''))), [
      'Yogurt, 14/20, poi Uova', 'Yogurt, 20/20, poi Uova', 'Uova, 0/8', 'Mozzarella, 6/20, poi Uova', 'Panna, 20/20, poi Uova',
    ])
  }, FULL)
})

test('SC-61: l’elenco non si muove da uno scaffale all’altro: cliccando nello stesso punto si sceglie lo stesso prodotto, anche se intanto uno ha trovato un ripiano', async () => {
  await inShop(async (page) => {
    // allo scarico ci sono spaghetti, riso e latte: del riso il ripiano c'è già, del camion che arriva no
    const names = async (): Promise<string[]> => (await list(page).getByRole('listitem').allInnerTexts()).map((text) => text.split('\n')[0])
    const open = async (name: string, col: number): Promise<void> => {
      await openCard(page, name, col, 2)
      await button(page, 'Cambia prodotto').click()
      await list(page).waitFor()
    }
    await open('Scaffale a parete piccolo 2', 3)
    const before = await names(), penne = list(page).getByRole('button', { name: /^Penne/ }), { x, y } = await whereStill(penne), rows = async () => Promise.all((await list(page).getByRole('listitem').all()).map(where)), places = await rows()
    assert.deepEqual(before.slice(0, 4), ['Spaghetti', 'Penne', 'Riso', 'Farina'])
    // le penne stanno arrivando, e non hanno un ripiano
    assert.match(await penne.innerText(), /in arrivo/)
    await page.mouse.click(x + 10, y + 10)
    await list(page).waitFor({ state: 'detached' })
    assert.equal((await lines(card(page)))[1], 'Penne')
    await open('Scaffale a parete piccolo 1', 2)
    assert.deepEqual([await names(), /in arrivo/.test(await penne.innerText())], [before, false])
    // sotto il nome adesso c'è quanti ce ne stanno, e nessuna tessera si è spostata
    await whereStill(penne)
    assert.deepEqual(await rows(), places)
    await page.mouse.click(x + 10, y + 10)
    await list(page).waitFor({ state: 'detached' })
    assert.deepEqual((await lines(card(page))).slice(1, 3), ['Spaghetti', 'poi Penne'])
  }, DELIVERY)
})

test('SC-61: con il «‹» o con Esc si torna alla scheda com’era, e di un doppio clic su «Cambia prodotto» vale solo il primo', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await button(page, 'Porta destra').click()
    const before = [await lines(card(page)), await yellow(page)]
    await button(page, 'Cambia prodotto').dblclick({ delay: 60 })
    await list(page).waitFor()
    // il secondo clic cade sull'elenco, che è appena comparso lì sotto: non sceglie un prodotto e non torna indietro
    await page.waitForTimeout(400)
    assert.equal(await list(page).count(), 1)
    await button(page, 'Indietro: Frigorifero a due porte 1').click()
    await list(page).waitFor({ state: 'detached' })
    assert.deepEqual([await lines(card(page)), await yellow(page)], before)
    // Esc chiude l'elenco e non la scheda; con la tastiera si riparte dal pulsante da cui si era venuti
    await tabTo(page, 'Cambia prodotto')
    await page.keyboard.press('Enter')
    await list(page).waitFor()
    await page.keyboard.press('Escape')
    await list(page).waitFor({ state: 'detached' })
    assert.deepEqual([[await lines(card(page)), await yellow(page)], await chosen(page)], [before, 'Cambia prodotto'])
  }, FULL)
})

test('SC-167: la tastiera entra nella scheda appena si apre; riempito un posto vuoto si riparte da lì, e uscendo dall’elenco dal pulsante che lo aveva aperto', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    // il primo Tab è già nella scheda, e non nella barra in alto
    await tabTo(page, 'Porta la vista qui', 1)
    const empty = shelf(page, 5), name = await heard(page, 5) ?? ''
    assert.match(name, /^Metti un prodotto/)
    await tabTo(page, name)
    await page.keyboard.press('Enter')
    await list(page).getByRole('button', { name: /^Burro/ }).press('Enter')
    await list(page).waitFor({ state: 'detached' })
    await becomes(async () => (await chosen(page)).startsWith('Burro') && await empty.locator(':focus').count(), 1)
    await page.keyboard.press('Escape')
    // uno scaffale senza niente: il pulsante che apre l'elenco è quello blu
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await tabTo(page, 'Metti un prodotto')
    await page.keyboard.press('Enter')
    await list(page).waitFor()
    await page.keyboard.press('Escape')
    await list(page).waitFor({ state: 'detached' })
    assert.equal(await chosen(page), 'Metti un prodotto')
  }, FRIDGE)
})

test('SC-13 e SC-04: nelle schede ogni nome si clicca, anche nel motivo di un pulsante spento: quello di un prodotto apre la sua pagina, quello di un arredo la sua scheda; tornando con il «‹» è ancora scelto lo stesso ripiano', async () => {
  /** Il «‹»: dice il nome della pagina da cui si è venuti. */
  const back = (page: Page, to: string): Locator => button(page, `Indietro: ${to}`)
  /** Clicca un nome, controlla dove si è arrivati, e torna indietro. */
  const thereAndBack = async (page: Page, name: { click(): Promise<void> }, product: string, from: string): Promise<void> => {
    await name.click()
    await tablet(page, 'Prodotti').getByRole('heading', { name: product, exact: true }).waitFor()
    await back(page, from).click()
    await card(page).waitFor()
    assert.deepEqual([(await lines(card(page)))[0], await back(page, from).count()], [from, 0])
  }
  await inShop(async (page) => {
    // il primo clic ha scelto un ripiano: da lì se ne sceglie un altro, e si va via da quello
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await shelf(page, 9).getByRole('button').click()
    const row = button(page, /^Mozzarella \d/)
    await thereAndBack(page, row, 'Mozzarella', 'Frigorifero a due porte 1')
    // tutta la riga, anche il prezzo in fondo
    await thereAndBack(page, row.getByText('€'), 'Mozzarella', 'Frigorifero a due porte 1')
    assert.deepEqual([(await about(page))[0], await yellow(page)], ['Mozzarella', [9]])
    // con «Tutto» non si parla di un prodotto solo, e non c'è un nome da cliccare
    await button(page, 'Tutto').click()
    assert.deepEqual([await about(page), await button(page, 'Tutti i ripiani').count()], [['Tutti i ripiani'], 0])
    // dove il ripiano è uno solo si clicca tutto il riquadro: l'immagine in basso a sinistra, il prezzo, e Invio da tastiera (SC-60)
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    const tile = button(page, /^Couscous \d/)
    for (const click of [() => tile.click({ position: { x: 40, y: 150 } }), () => tile.getByText('€').click(), () => tile.press('Enter')]) await thereAndBack(page, { click }, 'Couscous', 'Scaffale a parete piccolo 1')
  })
  await inShop(async (page) => {
    // scelto un modulo del retro, sotto compare la riga del suo prodotto
    await openCard(page, 'Scaffale industriale piccolo 1', 16, 2)
    await shelf(page, 2).getByRole('button').click()
    await thereAndBack(page, button(page, /^Penne \d/), 'Penne', 'Scaffale industriale piccolo 1')
  }, FULL)
  await inShop(async (page) => {
    await openCard(page, 'Scarico', 18, 9)
    await thereAndBack(page, button(page, 'Riso'), 'Riso', 'Scarico')
  }, DELIVERY)
  await inShop(async (page) => {
    // «Rifornisci» è spento perché nel retro non ce n'è: con un clic sul nome si arriva dove lo si ordina
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    const why = page.locator(`[id="${await button(page, 'Rifornisci').getAttribute('aria-describedby')}"]`)
    assert.equal((await lines(why)).join(' '), 'Couscous: non c’è niente da portare')
    await thereAndBack(page, why.getByRole('button', { name: 'Couscous', exact: true }), 'Couscous', 'Scaffale a parete piccolo 1')
  }, FULL)
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await page.keyboard.press('Enter')
    await openCard(page, 'Tu', 3, 4)
    await card(page).getByText('Stai montando').waitFor()
    await button(page, 'Scaffale a parete piccolo 1').click()
    await card(page).getByText('Lo stai già montando.').waitFor()
    await back(page, 'Tu').click()
    await card(page).getByText('Stai montando').waitFor()
    assert.deepEqual((await lines(card(page))).slice(0, 3), ['Tu', 'Stai montando', 'Scaffale a parete piccolo 1'])
  }, FIRST)
})
