// Le schede di ciò che si sceglie nel negozio (capitolo 8, SC-02, SC-54…SC-61). Con le regole vere, sulla mappa piatta; con quelle finte ciò che
// alle vere manca ancora.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { BAGS, DELIVERY, FIRST, FRIDGE, FULL, list, openCard } from './cards-tools'
import { chosen, resize, tabTo, where, whereStill } from './looking'
import { button, cell, inShop, lines, point, tablet, take } from './shop-page'
import { card, SMALLEST } from './states'

const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')
/** Un ripiano nella scheda aperta, dal suo numero. */
const shelf = (page: Page, number: number): Locator => card(page).locator(`li[value="${number}"]`)
/** Ciò che si è scelto: un ripiano, una porta o «Tutto». */
const pressed = (page: Page): Locator => card(page).locator('button[aria-pressed="true"]')
/** Ciò che si è scelto, com'è scritto sopra i suoi pulsanti. */
const about = async (page: Page): Promise<string> => (await lines(card(page).locator('footer')))[0]
/** In fondo alla scheda di ogni arredo. */
const LAST = ['Sposta', 'Vendi']
/** Ciò che si legge di una cassa finché non è venuto nessuno (SC-59). */
const NOBODY = ['In fila', '0', 'Il primo aspetta da', '—', 'Scontrini di oggi', '0']
/** I dieci ripiani del frigo pieno. */
const SHELVES = [
  'Latte fresco', '8/8', 'Latte fresco', '8/8', 'Latte fresco', '8/8', 'Latte fresco', '3/8', 'Latte fresco', '0/8',
  'Yogurt', '14/20', 'Yogurt', '20/20', 'Burro', '0/25', '!', 'Mozzarella', '6/20', 'Panna', '20/20',
]

test('SC-02: il tablet sta al centro e lascia vedere il negozio intorno; la scheda sta a destra, sotto la barra in alto, alta quanto serve', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Cassa 1', 9, 9)
    const small = await whereStill(card(page))
    assert.deepEqual([small.width, small.x + small.width], [340, 1268])
    assert.ok(small.y > 44 && small.y < 64, JSON.stringify(small))
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    const tall = await whereStill(card(page))
    assert.deepEqual([tall.x, tall.y, tall.width], [small.x, small.y, small.width])
    assert.ok(tall.height > small.height + 150 && tall.y + tall.height < 720, JSON.stringify({ small, tall }))
    await page.keyboard.press('1')
    const { x, y, width, height } = await whereStill(tablet(page))
    // il 91% della finestra in larghezza e il 92% in altezza: 1165 × 662
    assert.ok(Math.abs(width - 1165) < 1 && Math.abs(height - 662) < 1.5, `${width} × ${height}`)
    assert.ok(Math.abs(x + width / 2 - 640) < 1 && Math.abs(y + height / 2 - 360) < 1.5, JSON.stringify({ x, y, width, height }))
  }, FULL)
})

test('SC-54: in una scheda si legge sempre nello stesso ordine: nome e mirino, che cosa succede, che cosa c’è dentro, i pulsanti, i numeri, in fondo «Sposta» e «Vendi»; e ciò che non esiste non c’è', async () => {
  await inShop(async (page) => {
    const read = await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    assert.deepEqual(read, [
      'Frigorifero a due porte 1', 'Burro: nessun pezzo in sala.', 'Tutto', 'Porta sinistra', 'Porta destra', ...SHELVES,
      'Latte fresco, secondo ripiano a sinistra', 'Rifornisci', 'È già tutto pieno', 'Assegna prodotto', 'Riporta in magazzino', 'Pagato 1.250 €', 'Sposta', 'Non c’è posto per 4 pezzi', 'Vendi',
    ])
    const [name, find, says, shelves, restock, paid, sell] = await Promise.all([
      card(page).getByRole('heading'), button(page, 'Porta la vista qui'), card(page).getByText('Burro: nessun pezzo in sala.'), card(page).getByRole('list'), button(page, 'Rifornisci'), card(page).getByText('Pagato'), button(page, 'Vendi'),
    ].map(where))
    assert.ok(Math.abs(name.y + name.height / 2 - find.y - find.height / 2) < 2 && find.x > name.x, 'il mirino non è sulla riga del nome')
    const down = [name, says, shelves, restock, paid, sell]
    down.slice(1).forEach((thing, at) => assert.ok(down[at].y + down[at].height <= thing.y, JSON.stringify({ at, down })))
    /** «Sposta» da una parte e «Vendi» dall'altra, sulla stessa riga: quanto è lontano ognuno dal suo bordo. */
    const sides = async (): Promise<number[]> => {
      const [all, move, sell] = await Promise.all([card(page).locator('footer'), button(page, 'Sposta'), button(page, 'Vendi')].map(where))
      return [move.y - sell.y, move.x - all.x, all.x + all.width - sell.x - sell.width].map(Math.round)
    }
    assert.deepEqual(await sides(), [0, 12, 12])
    // una cassa ha un ripiano solo, quello delle sue buste (ME-112): non c'è niente da scegliere, e un altro prodotto non glielo si dà
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), ['Cassa 1', 'Tutto a posto.', ...NOBODY, 'Buste', '500 su 500', 'Servi', 'Rifornisci', 'È già tutto pieno', 'Pagato 600 €', ...LAST])
    assert.deepEqual(await sides(), [0, 12, 12])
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
      ['Frigorifero a due porte 1', 8, 2, 'Burro: nessun pezzo in sala.'], ['Frigorifero a due porte 2', 10, 2, 'Tutto a posto.'], ['Scaffale industriale piccolo 1', 16, 2, 'Qui c’è ancora posto.'],
    ] as const) assert.equal((await openCard(page, name, col, row))[1], says)
  }, FULL)
  await inShop(async (page) => {
    assert.equal((await openCard(page, 'Scaffale a parete piccolo 1', 2, 2))[1], 'Nessun prodotto: scegli che cosa metterci.')
  }, FRIDGE)
})

test('SC-56: la frase cambia da sola: la cassa in viaggio dice fra quanto arriva, e quando arriva la stessa scheda dice che è da montare', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 1', 2, 2), ['Scaffale a parete piccolo 1', 'Da montare: 15 minuti.', 'Monta', 'Pagato 150 €', ...LAST])
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), ['Cassa 1', 'Arriva tra 2 minuti', 'Pagato 600 €', 'Sposta', 'È ancora in viaggio', 'Vendi'])
    // due minuti di gioco sono due secondi
    await page.keyboard.press('Space')
    await card(page).getByText('Arriva tra 1 minuto', { exact: true }).waitFor()
    await card(page).getByText('Da montare: 30 minuti.', { exact: true }).waitFor()
    await page.keyboard.press('Space')
    assert.deepEqual(await lines(card(page)), ['Cassa 1', 'Da montare: 30 minuti.', 'Monta', 'Pagato 600 €', ...LAST])
  }, FIRST)
})

test('SC-57: la riga dopo dice chi se ne occupa: per ora solo tu, sia per un pacco da montare sia per la merce che manca', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await button(page, 'Monta').click()
    await card(page).getByText('Lo stai già montando.').waitFor()
    // la riga ha preso il posto del pulsante
    assert.deepEqual(await lines(card(page)), ['Scaffale a parete piccolo 1', 'Da montare: 15 minuti.', 'Lo stai già montando.', 'Pagato 150 €', ...LAST])
    // nella scheda di un altro pacco invece non c'è: di quello non se ne occupa nessuno
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 2', 3, 2), ['Scaffale a parete piccolo 2', 'Da montare: 15 minuti.', 'Monta', 'Pagato 150 €', ...LAST])
  }, FIRST)
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    // lo stesso vale per la merce, qualunque ripiano si scelga: nella scheda il lavoro è uno solo
    for (const choose of [shelf(page, 3), button(page, 'Tutto')]) {
      await choose.click()
      assert.deepEqual((await lines(card(page).locator('footer'))).slice(1), ['Ci stai già portando la merce.', 'Assegna prodotto', 'Riporta in magazzino', 'Pagato 1.250 €', ...LAST])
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

test('SC-36: cliccando un ripiano la scheda si apre su quello: è lo stesso che si legge accanto al puntatore', async () => {
  await inShop(async (page) => {
    // il frigorifero 1 sta alle caselle 8 e 9, e la mappa ne disegna i ripiani in due file da cinque, una per porta
    const left = cell(8, 2).x - 21, top = cell(8, 2).y - 21
    for (const [shelf, wanted] of [[1, 'Latte fresco 8 su 8'], [4, 'Latte fresco 3 su 8'], [8, 'Burro 0 su 25'], [10, 'Panna 20 su 20']] as const) {
      const x = left + ((shelf - 1) % 5 + 0.5) * (84 / 5), y = top + (shelf > 5 ? 0.75 : 0.25) * 42
      await page.mouse.move(x + 3, y)
      await page.mouse.move(x, y)
      await beside(page).getByText(`Frigorifero a due porte 1 · ${wanted}`).waitFor()
      await page.mouse.click(x, y)
      await card(page).locator(`li[value="${shelf}"] button[aria-pressed="true"]`).waitFor()
      assert.equal(await pressed(page).count(), 1)
      assert.equal((await lines(card(page).locator(`li[value="${shelf}"]`))).slice(0, 2).join(' '), wanted.replace(' su ', '/'))
    }
  }, FULL)
})

test('SC-172: se la finestra è bassa scorrono i ripiani e non i pulsanti: quello di cui si parla si vede subito, e tornando da un elenco si ritrova il punto dov’era', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await resize(page, SMALLEST)
    const scrolling = card(page).locator('footer').locator('xpath=preceding-sibling::div'), scrolled = (): Promise<number> => scrolling.evaluate((node) => node.scrollTop)
    // dal prodotto che manca si torna al frigo, già sul suo ripiano: è il terzo a destra, che dall'inizio non si vedrebbe tutto
    await card(page).getByRole('button', { name: 'Burro', exact: true }).first().click()
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Frigorifero a due porte 1', exact: true }).click()
    await card(page).locator('li[value="8"] button[aria-pressed="true"]').waitFor()
    const its = await whereStill(shelf(page, 8)), view = await where(scrolling)
    assert.ok(await scrolled() > 0 && its.y >= view.y && its.y + its.height <= view.y + view.height, JSON.stringify({ its, view }))
    // chi poi scorre da sé, dopo un elenco ritrova il suo punto
    await scrolling.evaluate((node) => node.scrollTo(0, 7))
    await button(page, 'Assegna prodotto').click()
    await list(page).waitFor()
    assert.equal(await scrolled(), 0)
    await button(page, 'Annulla').click()
    await list(page).waitFor({ state: 'detached' })
    assert.equal(await scrolled(), 7)
  }, FULL)
})

test('SC-60: i ripiani sono disegnati al loro posto: una colonna sotto ogni porta, e di una gondola si vedono i due lati', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await whereStill(card(page))
    const at = await Promise.all(Array.from({ length: 10 }, (_, index) => where(shelf(page, index + 1))))
    const [left, right] = [await where(button(page, 'Porta sinistra')), await where(button(page, 'Porta destra'))]
    for (let row = 0; row < 5; row++) {
      const [one, other] = [at[row], at[row + 5]]
      assert.ok(Math.abs(one.y - other.y) < 1 && Math.abs(one.x - left.x) < 2 && Math.abs(other.x - right.x) < 2 && one.x + one.width <= other.x, JSON.stringify({ row, one, other, left, right }))
      assert.ok(one.y >= left.y + left.height && (row === 0 || one.y >= at[row - 1].y + at[row - 1].height), `la riga ${row + 1} non sta sotto quella prima`)
    }
    // chi finisce i pezzi ha il «!», e il nome sta in alto con sotto i pezzi e quanti ce ne stanno
    assert.deepEqual(await lines(shelf(page, 8)), ['Burro', '0/25', '!'])
    assert.equal(await shelf(page, 8).getByRole('img', { name: 'Finito in tutta la sala' }).count(), 1)

    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    const order = await Promise.all([card(page).getByText('Davanti', { exact: true }), shelf(page, 1), card(page).getByText('Dietro', { exact: true }), shelf(page, 2)].map(where))
    order.slice(1).forEach((thing, row) => assert.ok(order[row].y + order[row].height <= thing.y, JSON.stringify(order)))
    assert.deepEqual([await lines(shelf(page, 1)), await lines(shelf(page, 2))], [['Spaghetti', '35/35'], ['Penne', '30/35']])
    // di porte non ne ha: non se ne parla
    assert.equal(await button(page, /^Porta (sinistra|destra)$/).count(), 0)
  }, FULL)
})

test('SC-60: si sceglie un ripiano, una porta intera o «Tutto», e sotto si legge che cosa si è scelto e che cosa si può fare; un clic nel negozio vale più di prima', async () => {
  await inShop(async (page) => {
    // davanti è pieno e dietro no: il motivo è scritto sotto il pulsante solo quando serve (SC-10)
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    for (const [choose, wanted, can] of [[shelf(page, 1), 'Spaghetti, davanti', false], [shelf(page, 2), 'Penne, dietro', true], [button(page, 'Tutto'), 'Tutti i ripiani', true]] as const) {
      await choose.click()
      assert.deepEqual([await about(page), await button(page, 'Rifornisci').isEnabled(), await card(page).getByText('È già tutto pieno').count()], [wanted, can, can ? 0 : 1])
    }
  }, FULL)
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    for (const [name, wanted] of [['Porta destra', 'Porta destra'], ['Tutto', 'Tutti i ripiani'], ['Porta sinistra', 'Porta sinistra']] as const) {
      await button(page, name).click()
      assert.deepEqual([await pressed(page).allInnerTexts(), await about(page)], [[name], wanted], name)
    }
    for (const [number, wanted] of [[8, 'Burro, terzo ripiano a destra'], [3, 'Latte fresco, terzo ripiano a sinistra'], [10, 'Panna, quinto ripiano a destra']] as const) {
      await shelf(page, number).click()
      assert.deepEqual([await pressed(page).count(), await about(page)], [1, wanted], String(number))
    }
    // cliccando nel negozio lo stesso ripiano di prima, la scheda torna su quello
    const [, , , ...rest] = await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    assert.ok(rest.includes('Latte fresco, secondo ripiano a sinistra'), rest.join(' · '))
  }, 'show=full')
})

test('SC-E2: cliccando un prodotto finito sono già scelti tutti i suoi ripiani: ordinarlo sono tre clic, rifornirlo due, e mentre si riempiono la scelta non cambia', async () => {
  await inShop(async (page) => {
    /** Clicca l'ottavo ripiano del frigo: il burro, l'unico prodotto finito. */
    const openEmpty = (): Promise<string[]> => openCard(page, 'Frigorifero a due porte 1', 8.5, 2.25)
    const both = async (): Promise<unknown[]> => [await about(page), await card(page).locator('[data-in]').evaluateAll((all) => all.map((one) => one.closest('li')?.value)), await pressed(page).count()]
    await openEmpty()
    // di ripiani ne ha uno solo: è quello
    assert.deepEqual([await about(page), await pressed(page).count()], ['Burro, terzo ripiano a destra', 1])
    await shelf(page, 5).click()
    await button(page, 'Assegna prodotto').click()
    await list(page).getByRole('button', { name: /^Burro/ }).click()
    await list(page).waitFor({ state: 'detached' })
    // scelto dalla scheda, un ripiano resta uno
    assert.equal(await about(page), 'Burro, quinto ripiano a sinistra')
    await page.keyboard.press('Escape')
    await openEmpty()
    assert.deepEqual(await both(), ['Burro, 2 ripiani', [5, 8], 0])
    assert.equal(await button(page, 'Rifornisci').isEnabled(), false)
    // il secondo clic apre il prodotto, il terzo lo mette nel carrello
    await card(page).locator('footer').getByRole('button', { name: 'Burro', exact: true }).first().click()
    await tablet(page, 'Prodotti').getByRole('region', { name: 'Dov’è la merce' }).getByRole('button', { name: 'Ordina' }).click()
    await button(page, /^Paga /).waitFor()
    await tablet(page, 'Prodotti').getByRole('navigation', { name: 'Pagine' }).getByRole('button', { name: 'Ordina' }).click()
    await button(page, 'Guarda e paga').click()
    await button(page, /^Paga /).click()
    await tablet(page, 'Prodotti').getByRole('table').waitFor()
    await page.keyboard.press('Escape')
    await openEmpty()
    await card(page).getByText('Burro: in arrivo alle 10:30').waitFor()
    await page.clock.install()
    await page.keyboard.press('Space')
    /** Fa passare il tempo, due secondi alla volta, finché nella scheda non si legge una cosa. Il burro arriva dopo mezz'ora di gioco. */
    const until = async (thing: Locator): Promise<void> => {
      for (let looks = 0; looks < 80 && !await thing.count(); looks++) await page.clock.runFor(2_000)
      assert.equal(await thing.count(), 1)
    }
    await until(card(page).locator('footer button:not([aria-disabled=true])', { hasText: 'Rifornisci' }))
    await page.keyboard.press('Enter')
    // i pezzi sono arrivati su un ripiano solo, e il burro non è più finito: sono scelti ancora tutti e due
    await until(shelf(page, 5).getByText('20/25'))
    assert.equal(await shelf(page, 8).getByRole('img', { name: 'Finito in tutta la sala' }).count(), 0)
    assert.deepEqual(await both(), ['Burro, 2 ripiani', [5, 8], 0])
    // andando alla pagina del burro e tornando, anche
    await card(page).locator('footer').getByRole('button', { name: 'Burro', exact: true }).first().click()
    await page.getByRole('button', { name: /^Indietro: / }).click()
    await card(page).waitFor()
    assert.deepEqual(await both(), ['Burro, 2 ripiani', [5, 8], 0])
    // un altro clic nel negozio, adesso che il burro c'è, sceglie quel ripiano solo
    await openEmpty()
    assert.equal(await about(page), 'Burro, terzo ripiano a destra')
  })
})

test('SC-60: «Rifornisci», o Invio, manda il proprietario: chi se ne occupa si legge subito, i pezzi arrivano, e la scheda non si muove sotto il puntatore', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    assert.equal(await about(page), 'Penne, dietro')
    const before = await whereStill(card(page)), pressing = await where(button(page, 'Rifornisci')), next = await where(button(page, 'Assegna prodotto')), coming = card(page).getByText('Ci stai già portando la merce.')
    await page.keyboard.press('Enter')
    await coming.waitFor()
    // la riga prende il posto del pulsante, ed è alta come lui (SC-57)
    const { y, height } = await where(coming)
    assert.deepEqual([await button(page, 'Rifornisci').count(), y, height], [0, pressing.y, pressing.height])
    assert.deepEqual([await whereStill(card(page)), await where(button(page, 'Assegna prodotto'))], [before, next])
    await page.keyboard.press('Space')
    // le penne sono in fondo al magazzino: a piedi sono una dozzina di minuti di gioco, cioè di secondi
    await shelf(page, 2).getByText('35/35').waitFor({ timeout: 40_000 })
    await card(page).getByText('È già tutto pieno').waitFor()
    await coming.waitFor({ state: 'detached' })
    assert.equal(await button(page, 'Rifornisci').isEnabled(), false)
    assert.deepEqual([await whereStill(card(page)), await where(button(page, 'Rifornisci')), await where(button(page, 'Assegna prodotto'))], [before, pressing, next], 'la scheda si è mossa da sola')
  }, FULL)
})

test('SC-59: di un arredo da deposito si leggono i moduli, con prodotto, pezzi e se sono assegnati o liberi; si assegnano e si liberano, e la merce resta dov’è', async () => {
  await inShop(async (page) => {
    const top = ['Scaffale industriale piccolo 1', 'Qui c’è ancora posto.', 'Tutto'], assigning = async (product: RegExp): Promise<void> => {
      await list(page).getByRole('button', { name: product }).click()
      await list(page).waitFor({ state: 'detached' })
    }
    // liberi, ma con della merce: ce l'ha messa una consegna (ME-39). Da rifornire e da riportare indietro non c'è niente
    assert.deepEqual(await openCard(page, 'Scaffale industriale piccolo 1', 16, 2), [
      ...top, 'Spaghetti', 'libero', '60/100', 'Penne', 'libero', '72/100', 'Spaghetti, primo modulo', 'Assegna prodotto', 'Pagato 260 €', ...LAST,
    ])
    await button(page, 'Assegna prodotto').click()
    await list(page).waitFor()
    await assigning(/^Spaghetti/)
    assert.deepEqual(await lines(card(page)), [...top, 'Spaghetti', 'assegnato', '60/100', 'Penne', 'libero', '72/100', 'Spaghetti, primo modulo', 'Assegna prodotto', 'Libera', 'Pagato 260 €', ...LAST])
    // un modulo assegnato si libera con il suo pulsante: nell'elenco «Nessun prodotto» non c'è
    await button(page, 'Tutto').click()
    await page.keyboard.press('Enter')
    await list(page).waitFor()
    assert.equal(await button(page, 'Nessun prodotto').count(), 0)
    await assigning(/^Riso/)
    assert.deepEqual((await lines(card(page))).slice(3, 10), ['Spaghetti', 'poi Riso', '60/100', 'Penne', 'poi Riso', '72/100', 'Tutti i moduli'])
    await button(page, 'Libera').click()
    await button(page, 'Libera').waitFor({ state: 'detached' })
    assert.deepEqual((await lines(card(page))).slice(3, 10), ['Spaghetti', 'libero', '60/100', 'Penne', 'libero', '72/100', 'Tutti i moduli'])
  }, FULL)
  await inShop(async (page) => {
    assert.deepEqual((await openCard(page, 'Scaffale industriale piccolo 1', 16, 2)).slice(2), ['Tutto', 'Libero', 'Libero', 'Libero, primo modulo', 'Assegna prodotto', 'Pagato 260 €', ...LAST])
  }, 'show=empty')
})

test('ME-112 e SC-59: una cassa dice quante buste ha, «Buste: 100 su 500»; il nome porta a dove si ordinano, «Rifornisci» gliele fa portare, e se nel retro non ce ne sono è spento e lo dice', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), [
      'Cassa 1', 'Tutto a posto.', ...NOBODY, 'Buste', '100 su 500', 'Servi', 'Rifornisci', 'Buste di carta: non c’è niente da portare', 'Pagato 600 €', ...LAST,
    ])
    // un ripiano già loro: non gli si dà un prodotto, non si libera e non si svuota
    for (const name of ['Assegna prodotto', 'Riporta in magazzino', 'Libera']) assert.equal(await button(page, name).count(), 0)
    const name = await where(button(page, 'Buste')), units = await where(card(page).getByText('100 su 500'))
    assert.ok(name.x < units.x && Math.abs(name.y + name.height / 2 - units.y - units.height / 2) <= 1, JSON.stringify({ name, units }))
    await button(page, 'Buste').click()
    await tablet(page, 'Prodotti').getByRole('heading', { name: 'Buste di carta', exact: true }).waitFor()
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Ordina', exact: true }).first().waitFor()
    await button(page, 'Indietro: Cassa 1').click()
    await card(page).getByText('100 su 500').waitFor()
  }, FRIDGE)
  await inShop(async (page) => {
    assert.deepEqual(await openCard(page, 'Cassa 1', 9, 9), ['Cassa 1', 'Qui mancano le buste di carta.', ...NOBODY, 'Buste', '0 su 500', 'Servi', 'Rifornisci', 'Pagato 600 €', ...LAST])
    const all = async () => [await whereStill(card(page)), await where(button(page, 'Buste')), await where(button(page, 'Vendi'))], before = await all(), pressing = await where(button(page, 'Rifornisci'))
    await page.keyboard.press('Enter')
    const coming = card(page).getByText('Ci stai già portando le buste.')
    await coming.waitFor()
    assert.deepEqual([await button(page, 'Rifornisci').count(), (await where(coming)).y, await all()], [0, pressing.y, before])
    await page.keyboard.press('Space')
    await coming.waitFor({ state: 'detached', timeout: 30_000 })
    // un collo solo, da cento
    assert.deepEqual(await lines(card(page)), ['Cassa 1', 'Tutto a posto.', ...NOBODY, 'Buste', '100 su 500', 'Servi', 'Rifornisci', 'Buste di carta: non c’è niente da portare', 'Pagato 600 €', ...LAST])
    assert.deepEqual([await all(), await where(button(page, 'Rifornisci'))], [before, pressing], 'la scheda si è mossa da sola')
  }, BAGS)
})

test('SC-61: «Assegna prodotto» apre un elenco al posto della scheda: i prodotti adatti con quanti pezzi ci stanno, sempre nello stesso ordine; quanti il negozio ne ha già, se non sono su un ripiano; in fondo ciò che lì non va e perché', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await shelf(page, 8).click()
    const before = await whereStill(card(page))
    await button(page, 'Assegna prodotto').click()
    await list(page).waitFor()
    // è la stessa scheda, nello stesso posto: niente si mette sopra
    const after = await whereStill(card(page))
    assert.deepEqual([await card(page).count(), await page.getByRole('dialog').count(), after.x, after.y, after.width], [1, 0, before.x, before.y, before.width])
    assert.equal(await card(page).getByText('0/25').count(), 0)
    const read = await lines(card(page))
    assert.deepEqual(read.slice(0, -3), [
      'Frigorifero a due porte 1', 'Assegna prodotto', 'Burro, terzo ripiano a destra', 'Ce ne stanno',
      'Latte fresco', '8', 'Latte senza lattosio', '8', 'Yogurt', '20', 'Burro', '25', 'Panna', '20', 'Mozzarella', '20', 'Ricotta', '12 in arrivo', '16', 'Uova', '8', 'Budino', '20',
      'Pasta fresca', 'Ne hai già 12, altri 12 in arrivo', '12',
    ])
    assert.deepEqual(read.slice(-3), ['Nessun prodotto', 'Non adatti qui', 'Annulla'])
    // quello che c'è adesso è segnato
    assert.deepEqual((await card(page).locator('button[aria-current]').allInnerTexts()).map((text) => text.split('\n')[0]), ['Burro'])
    // i motivi si leggono solo se li si vuole sapere (ME-102)
    await button(page, 'Non adatti qui').click()
    const all = await lines(card(page)), first = all.indexOf('Non adatti qui') + 1
    assert.deepEqual(all.slice(first, first + 2), ['Spaghetti', 'Qui non si può mettere: Spaghetti'])
    // di una cosa che va in un altro posto si può solo leggere: non è un pulsante
    assert.equal(await card(page).getByRole('button', { name: /^Spaghetti/ }).count(), 0)
  }, 'show=full')
  // senza un cartellino non c'è niente da togliere
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    assert.deepEqual((await lines(card(page).locator('footer'))), ['Assegna prodotto', 'Riporta in magazzino', 'Qui non c’è niente da riportare', 'Pagato 150 €', ...LAST])
    // da rifornire non c'è niente: Invio è di «Assegna prodotto»
    await page.keyboard.press('Enter')
    await list(page).waitFor()
    assert.equal(await button(page, 'Nessun prodotto').count(), 0)
  }, FRIDGE)
})

test('SC-61: un prodotto scelto vale subito, senza conferma, e si torna alla scheda; i pezzi di prima restano finché non si vendono, e sul ripiano si legge che cosa verrà dopo', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    const assign = async (product: string | RegExp): Promise<void> => {
      await button(page, 'Assegna prodotto').click()
      await list(page).getByRole('button', { name: product }).click()
      await list(page).waitFor({ state: 'detached' })
    }
    // il quinto è vuoto: cambia tutto
    await shelf(page, 5).click()
    await assign(/^Burro/)
    assert.deepEqual([await lines(shelf(page, 5)), await about(page)], [['Burro', '0/25', '!'], 'Burro, quinto ripiano a sinistra'])
    // il decimo è pieno di panna: quella resta in vendita (ME-50)
    await shelf(page, 10).click()
    await assign(/^Yogurt/)
    assert.deepEqual([(await lines(shelf(page, 10))).join(' '), await about(page)], ['Panna poi Yogurt 20/20', 'Panna, quinto ripiano a destra'])
    await assign('Nessun prodotto')
    assert.equal((await lines(shelf(page, 10))).join(' '), 'Panna poi niente 20/20')
    // senza un cartellino non c'è niente da portare (ME-49), e di un ripiano libero non si può togliere niente
    assert.equal(await button(page, 'Rifornisci').count(), 0)
    // una porta intera in una volta sola
    await button(page, 'Porta destra').click()
    await assign(/^Uova/)
    const door = await Promise.all([6, 7, 8, 9, 10].map(async (number) => (await lines(shelf(page, number))).slice(0, -1).join(' ')))
    assert.deepEqual(door, ['Yogurt poi Uova', 'Yogurt poi Uova', 'Uova', 'Mozzarella poi Uova', 'Panna poi Uova'])
  }, FULL)
})

test('SC-61: l’elenco non si muove da uno scaffale all’altro: cliccando nello stesso punto si sceglie lo stesso prodotto, anche se intanto uno ha trovato un ripiano', async () => {
  await inShop(async (page) => {
    // allo scarico ci sono spaghetti, riso e latte: del riso il ripiano c'è già, del camion che arriva no
    const names = async (): Promise<string[]> => (await list(page).getByRole('listitem').allInnerTexts()).map((text) => text.split('\n')[0])
    const open = async (name: string, col: number): Promise<void> => {
      await openCard(page, name, col, 2)
      await button(page, 'Assegna prodotto').click()
      await list(page).waitFor()
    }
    await open('Scaffale a parete piccolo 2', 3)
    const before = await names(), penne = list(page).getByRole('button', { name: /^Penne/ }), { x, y } = await whereStill(penne), rows = async () => Promise.all((await list(page).getByRole('listitem').all()).map(where)), places = await rows()
    assert.deepEqual(before.slice(0, 4), ['Spaghetti', 'Penne', 'Riso', 'Farina'])
    // le penne stanno arrivando, e non hanno un ripiano
    assert.match(await penne.innerText(), /in arrivo/)
    await page.mouse.click(x + 10, y + 10)
    await list(page).waitFor({ state: 'detached' })
    assert.equal((await lines(shelf(page, 1)))[0], 'Penne')
    await open('Scaffale a parete piccolo 1', 2)
    assert.deepEqual([await names(), /in arrivo/.test(await penne.innerText())], [before, false])
    // sotto il nome non si legge più niente, e nessuna riga si è spostata
    await whereStill(penne)
    assert.deepEqual(await rows(), places)
    await page.mouse.click(x + 10, y + 10)
    await list(page).waitFor({ state: 'detached' })
    assert.match((await lines(shelf(page, 1))).join(' '), /^Spaghetti poi Penne/)
  }, DELIVERY)
})

test('SC-61: con «Annulla» o con Esc si torna alla scheda com’era, e di un doppio clic su «Assegna prodotto» vale solo il primo', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await button(page, 'Porta destra').click()
    const before = await lines(card(page))
    await button(page, 'Assegna prodotto').dblclick({ delay: 60 })
    await list(page).waitFor()
    // il secondo clic cade sull'elenco, che è appena comparso lì sotto: non sceglie un prodotto e non torna indietro
    await page.waitForTimeout(400)
    assert.equal(await list(page).count(), 1)
    await button(page, 'Annulla').click()
    await list(page).waitFor({ state: 'detached' })
    assert.deepEqual(await lines(card(page)), before)
    // Esc chiude l'elenco e non la scheda; con la tastiera si riparte dal pulsante da cui si era venuti
    await tabTo(page, 'Assegna prodotto')
    await page.keyboard.press('Enter')
    await list(page).waitFor()
    await page.keyboard.press('Escape')
    await list(page).waitFor({ state: 'detached' })
    assert.deepEqual([await lines(card(page)), await chosen(page)], [before, 'Assegna prodotto'])
  }, FULL)
})

test('SC-13 e SC-04: nelle schede ogni nome si clicca, anche nel motivo di un pulsante spento: quello di un prodotto apre la sua pagina, quello di un arredo la sua scheda; tornando con il «‹» è ancora scelto lo stesso ripiano', async () => {
  /** Il «‹»: come si chiama la pagina da cui si è venuti. */
  const back = (page: Page): Locator => page.getByRole('button', { name: /^Indietro: / })
  /** Clicca un nome, controlla dove si è arrivati, e torna indietro. */
  const thereAndBack = async (page: Page, name: Locator, product: string, from: string): Promise<void> => {
    await name.click()
    await tablet(page, 'Prodotti').getByRole('heading', { level: 2, name: product, exact: true }).waitFor()
    assert.equal(await back(page).innerText(), from)
    await back(page).click()
    await card(page).waitFor()
    assert.deepEqual([(await lines(card(page)))[0], await back(page).count()], [from, 0])
  }
  await inShop(async (page) => {
    // il primo clic ha scelto un ripiano: da lì se ne sceglie un altro, e si va via da quello
    await openCard(page, 'Frigorifero a due porte 1', 8, 2)
    await shelf(page, 9).getByRole('button').click()
    const line = card(page).locator('footer').getByRole('button').first()
    assert.equal(await about(page), 'Mozzarella, quarto ripiano a destra')
    await thereAndBack(page, line, 'Mozzarella', 'Frigorifero a due porte 1')
    assert.deepEqual([await about(page), await shelf(page, 9).locator('[aria-pressed="true"]').count()], ['Mozzarella, quarto ripiano a destra', 1])
    // nella prima frase c'è il prodotto che manca: dalla sua pagina lo si ordina
    await thereAndBack(page, card(page).getByRole('button', { name: 'Burro', exact: true }).first(), 'Burro', 'Frigorifero a due porte 1')
    // con «Tutto» non si parla di un prodotto solo
    await button(page, 'Tutto').click()
    assert.deepEqual([await about(page), await card(page).locator('footer').getByRole('button').first().innerText()], ['Tutti i ripiani', 'Rifornisci'])
    // dove il ripiano è uno solo non c'è niente da scegliere: il nome è lì
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await thereAndBack(page, shelf(page, 1).getByRole('button'), 'Couscous', 'Scaffale a parete piccolo 1')
  })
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
    await card(page).getByText('Stai montando: ').waitFor()
    await button(page, 'Scaffale a parete piccolo 1').click()
    await card(page).getByText('Lo stai già montando.').waitFor()
    assert.equal(await back(page).innerText(), 'Tu')
    await back(page).click()
    assert.deepEqual((await lines(card(page))).slice(0, 2), ['Tu', 'Stai montando: Scaffale a parete piccolo 1.'])
  }, FIRST)
})
