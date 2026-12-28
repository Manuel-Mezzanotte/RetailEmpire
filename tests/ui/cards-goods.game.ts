// Le schede dello scarico, del camion e del proprietario (capitolo 8, SC-59). Con le regole vere, sulla mappa piatta, nella partita pronta
// `first-delivery`: alle 11:00 ci sono quattro colli allo scarico, tre scaffali vuoti nel retro, e un camion che sta entrando.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { BAGS, DELIVERY, FULL, list, openCard } from './cards-tools'
import { cutWhenLonger, hardToRead, resize, settled, tooSmall, where, whereStill } from './looking'
import { button, inShop, lines, tablet } from './shop-page'
import { card, SMALLEST, USUAL } from './states'

const spots = (page: Page): Locator => card(page).getByRole('listitem')

const openDock = (page: Page, english = false): Promise<string[]> => openCard(page, english ? 'Loading dock' : 'Scarico', 18, 9)
/**
 * Chiude la scheda, porta la vista altrove, e aspetta che si fermi: il negozio è un disegno, quindi si confrontano due fotografie. In pausa lì
 * non si muove altro.
 */
async function look(page: Page, key: 'p' | '0'): Promise<void> {
  await page.keyboard.press('Escape')
  await page.keyboard.press(key)
  const picture = (): Promise<Buffer> => page.screenshot({ clip: { x: 300, y: 100, width: 600, height: 400 } })
  let before = await picture()
  for (let looks = 0; looks < 50; looks++) {
    await page.waitForTimeout(100)
    const now = await picture()
    if (now.equals(before)) return
    before = now
  }
  assert.fail('la vista non si ferma')
}
/**
 * Preme Spazio appena nella scheda si legge una cosa. Lo fa la pagina, e non la prova: con il computer occupato la prova arriva un secondo dopo, e
 * il proprietario è già in fondo al negozio, dove la vista non lo può più mettere in mezzo.
 */
const pauseAt = (page: Page, words: string): Promise<void> => page.evaluate(async (awaited) => {
  while (!document.querySelector('section[aria-labelledby]')?.textContent?.replaceAll('\u00a0', ' ').includes(awaited)) await new Promise((done) => requestAnimationFrame(done))
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }))
}, words)
/** Porta la vista sul proprietario, che così sta in mezzo, e lo clicca. */
async function openOwner(page: Page, english = false): Promise<string[]> {
  await look(page, 'p')
  await page.mouse.move(646, 360)
  await page.mouse.move(640, 354)
  await page.mouse.click(640, 354)
  await page.getByRole('region', { name: english ? 'You' : 'Tu', exact: true }).waitFor()
  return lines(card(page))
}

test('SC-59: dello scarico si leggono i sei posti, uno per uno e disposti come sul piazzale, e quanto posto resta in magazzino', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openDock(page), [
      'Scarico', 'Qui ci sono 5 colli.', 'Latte fresco', '24/24', 'Latte fresco', '6/24', 'Riso', '10/10', 'Penne', '24/24', 'Farina', '7/12', 'Libero',
      'Magazzino', 'Posto libero: 25%', 'Porta in magazzino', 'Aggiungi uno scaffale',
    ])
    const boxes = await Promise.all((await spots(page).all()).map(where)), [first] = boxes
    // tre per riga; un posto libero è grande come gli altri
    assert.deepEqual(boxes.map(({ y }) => y === first.y), [true, true, true, false, false, false])
    assert.deepEqual(boxes.slice(3).map(({ x }) => x), boxes.slice(0, 3).map(({ x }) => x))
    assert.deepEqual(new Set(boxes.map(({ height }) => height)).size, 1)
  }, 'show=full')
})

test('SC-59, SC-08: nella finestra più piccola, e nelle due lingue, quanto posto resta sta su una riga sola con la sua ⓘ, che si legge tutta e non sposta la scheda', async () => {
  for (const [english, room, says] of [[false, 'Posto libero: 25%', 'La merce in viaggio conta come già arrivata.'], [true, 'Free space: 25%', 'Goods on their way count as already here.']] as const) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    await openDock(page, english)
    await resize(page, SMALLEST)
    const text = card(page).getByText(room, { exact: true }), info = button(page, english ? 'What it means: Free space' : 'Che cosa vuol dire: Posto libero'), before = await whereStill(card(page))
    const [bar, line, sign] = await Promise.all([text.locator('xpath=preceding-sibling::span'), text, info].map(where))
    // la barra, la scritta e la ⓘ, in fila e tutte dentro la scheda: per farcele stare si stringe la barra
    assert.ok(bar.width >= 32 && bar.x >= before.x + 12 && bar.x + bar.width <= line.x && line.x + line.width <= sign.x && sign.x + sign.width <= before.x + before.width - 6, JSON.stringify({ before, bar, line, sign }))
    assert.deepEqual([line.height < 30, sign.width, sign.height], [true, 32, 32])
    await info.hover()
    const told = page.getByRole('dialog').getByText(says, { exact: true })
    await told.waitFor()
    const { x, y, width, height } = await whereStill(told)
    assert.ok(x >= 8 && y >= 8 && x + width <= SMALLEST.width - 8 && y + height <= SMALLEST.height - 8, JSON.stringify({ x, y, width, height }))
    assert.deepEqual(await whereStill(card(page)), before)
    await page.mouse.move(600, 560)
    await told.waitFor({ state: 'detached' })
  }, 'show=full')
})

test('SC-57 e SC-59: «Porta in magazzino», o Invio, manda il proprietario; i colli spariscono uno alla volta e la scheda non si muove; ciò che non ha un posto resta, e si legge perché', async () => {
  await inShop(async (page) => {
    await openDock(page)
    // nella finestra più piccola un motivo lungo va su due righe: il suo posto resta anche quando non si può più leggere
    await resize(page, SMALLEST)
    const all = async () => ({ card: await whereStill(card(page)), spots: await Promise.all((await spots(page).all()).map(where)), next: await where(button(page, 'Aggiungi uno scaffale')) })
    const before = await all(), pressing = await where(button(page, 'Porta in magazzino')), coming = card(page).getByText('La stai già portando dentro.')
    await page.keyboard.press('Enter')
    await coming.waitFor()
    // la riga prende il posto del pulsante, ed è alta come lui
    const { y, height } = await where(coming)
    assert.deepEqual([await button(page, 'Porta in magazzino').count(), y, height, await all()], [0, pressing.y, pressing.height, before])
    await page.keyboard.press('Space')
    await card(page).getByText('Qui ci sono 3 colli.').waitFor({ timeout: 10_000 })
    assert.deepEqual((await spots(page).allInnerTexts()).map((text) => text.split('\n')[0]), ['Libero', 'Spaghetti', 'Riso', 'Latte fresco', 'Libero', 'Libero'])
    // il latte vuole un arredo freddo, e nel retro non c'è
    await coming.waitFor({ state: 'detached', timeout: 30_000 })
    await card(page).getByText('Qui c’è 1 collo.').waitFor()
    assert.deepEqual((await spots(page).allInnerTexts()).map((text) => text.split('\n')[0]), ['Libero', 'Libero', 'Libero', 'Latte fresco', 'Libero', 'Libero'])
    assert.equal(await button(page, 'Porta in magazzino').isEnabled(), false)
    assert.deepEqual((await lines(card(page))).slice(-3), ['Porta in magazzino', 'Latte fresco: serve uno scaffale refrigerato', 'Aggiungi uno scaffale'])
    assert.deepEqual([await all(), await where(button(page, 'Porta in magazzino'))], [before, pressing], 'la scheda si è mossa da sola')
  }, DELIVERY)
})

test('ME-46: anche la scheda di uno scaffale del retro dice quanti colli aspettano allo scarico e ha «Porta in magazzino»; dato un modulo a un prodotto che è lì, è il pulsante principale; la scheda non si muove', async () => {
  await inShop(async (page) => {
    const store = button(page, 'Porta in magazzino'), coming = card(page).getByText('La stai già portando dentro.'), colors = (): Promise<string[]> =>
      Promise.all([button(page, 'Assegna prodotto'), store].map((one) => one.evaluate((node) => getComputedStyle(node).backgroundColor)))
    assert.deepEqual((await openCard(page, 'Scaffale industriale piccolo 1', 16, 2)).slice(5), ['Libero, primo modulo', 'Assegna prodotto', 'Allo scarico: 4 colli', 'Porta in magazzino', 'Pagato 260 €', 'Sposta', 'Vendi'])
    const [green, white] = await colors()
    // finché il modulo è libero la prima cosa da fare è assegnarlo, e lo fa anche Invio
    await page.keyboard.press('Enter')
    await list(page).getByRole('button', { name: /^Riso/ }).click()
    await list(page).waitFor({ state: 'detached' })
    // il riso è lì fuori: adesso è quello il pulsante verde, e Invio lo manda a prendere
    assert.deepEqual([await colors(), green === white], [[white, green], false])
    const all = async () => [await whereStill(card(page)), ...await Promise.all([button(page, 'Assegna prodotto'), button(page, 'Sposta'), button(page, 'Vendi')].map(where))]
    const before = await all(), pressing = await where(store)
    await page.keyboard.press('Enter')
    await coming.waitFor()
    assert.deepEqual([await store.count(), (await where(coming)).y, await all()], [0, pressing.y, before])
    await page.keyboard.press('Space')
    await card(page).getByText('10/100').waitFor({ timeout: 30_000 })
    await coming.waitFor({ state: 'detached', timeout: 30_000 })
    // il riso è andato da solo nel suo modulo (ME-40); il latte vuole uno scaffale freddo, che non c'è
    assert.deepEqual((await lines(card(page))).slice(3), [
      'Riso', 'assegnato', '10/100', 'Penne', 'libero', '24/100', 'Riso, primo modulo', 'Assegna prodotto', 'Libera',
      'Allo scarico: 1 collo', 'Porta in magazzino', 'Latte fresco: serve uno scaffale refrigerato', 'Pagato 260 €', 'Sposta', 'Vendi',
    ])
    assert.deepEqual([await store.isEnabled(), await where(store), await all()], [false, pressing, before], 'la scheda si è mossa da sola')
    // «Riso, primo modulo»: il pulsante è largo almeno 32 e la parola meno, ma la virgola le resta attaccata (SC-13, SC-171)
    await resize(page, SMALLEST)
    const gap = await card(page).locator('footer').getByRole('button', { name: 'Riso', exact: true }).evaluate((name) => {
      const word = document.createRange(), sign = document.createRange()
      word.selectNodeContents(name)
      sign.selectNode(name.nextSibling ?? name)
      return sign.getBoundingClientRect().left - word.getBoundingClientRect().right
    })
    assert.ok(Math.abs(gap) < 1, `fra il nome e la virgola ci sono ${gap} px`)
  }, DELIVERY)
  // qui c'è posto per tutto: lo scarico si svuota mentre la si guarda, il pulsante si spegne e lo dice, e niente si sposta
  await inShop(async (page) => {
    assert.deepEqual((await openCard(page, 'Scaffale industriale piccolo 1', 16, 2)).slice(6), ['Assegna prodotto', 'Allo scarico: 2 colli', 'Porta in magazzino', 'Pagato 260 €', 'Sposta', 'Vendi'])
    const all = async () => [await whereStill(card(page)), ...await Promise.all([button(page, 'Porta in magazzino'), button(page, 'Sposta')].map(where))], before = await all()
    await button(page, 'Porta in magazzino').click()
    await page.keyboard.press('Space')
    await card(page).getByText('Allo scarico non c’è niente').waitFor({ timeout: 30_000 })
    assert.deepEqual((await lines(card(page))).slice(3), [
      'Buste di carta', 'libero', '100/1.000', 'Riso', 'libero', '10/100', 'Buste di carta, primo modulo', 'Assegna prodotto', 'Porta in magazzino', 'Allo scarico non c’è niente', 'Pagato 260 €', 'Sposta', 'Vendi',
    ])
    assert.deepEqual(await all(), before, 'la scheda si è mossa da sola')
  }, BAGS)
  // con lo scarico vuoto non c'è niente da portare, e non si legge niente
  await inShop(async (page) => assert.doesNotMatch((await openCard(page, 'Scaffale industriale piccolo 1', 16, 2)).join(), /scarico|Porta in magazzino/), FULL)
})

test('SC-162: «Aggiungi uno scaffale» apre Costruisci già su «Magazzino», qualunque cosa si guardasse prima; se nel retro non ce n’è ancora uno lo fa anche Invio', async () => {
  const category = async (page: Page): Promise<string[]> => {
    await tablet(page).getByRole('listitem').first().waitFor()
    return tablet(page).getByRole('navigation', { name: 'Categorie' }).locator('[aria-current]').allInnerTexts()
  }
  await inShop(async (page) => {
    await page.keyboard.press('1')
    await tablet(page).getByRole('searchbox').fill('cassa')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await openDock(page)
    await button(page, 'Aggiungi uno scaffale').click()
    await tablet(page).waitFor()
    assert.deepEqual([await category(page), await tablet(page).getByRole('searchbox').inputValue(), await card(page).count()], [['Magazzino'], '', 0])
    // con il «‹» si torna alla scheda (SC-04)
    await button(page, 'Indietro: Scarico').click()
    assert.equal((await lines(card(page)))[0], 'Scarico')
  }, 'show=full')
  await inShop(async (page) => {
    const read = await openDock(page)
    assert.deepEqual(read.slice(-4), ['Nel retro non c’è ancora uno scaffale: la merce resta allo scarico.', 'Porta in magazzino', 'Allo scarico non c’è niente', 'Aggiungi uno scaffale'])
    await page.keyboard.press('Enter')
    await tablet(page).waitFor()
    assert.deepEqual(await category(page), ['Magazzino'])
  }, 'show=empty')
})

test('SC-59 e SC-37: del camion si legge che cosa porta; quando se ne va la sua scheda si chiude da sola', async () => {
  await inShop(async (page) => {
    // entra in un minuto di gioco, cioè in un secondo: poi si ferma il tempo, e lui sta fermo lì
    await page.keyboard.press('Space')
    await page.waitForTimeout(1_500)
    await page.keyboard.press('Space')
    assert.deepEqual(await openCard(page, 'Camion', 22, 10), ['Camion', 'Porta 2 colli.', 'Penne', '1 collo', '24 pezzi', 'Farina', '1 collo', '12 pezzi'])
    await resize(page, SMALLEST)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
    const place = await card(page).evaluateHandle((one) => one.parentElement)
    await page.keyboard.press('Space')
    await card(page).waitFor({ state: 'detached', timeout: 30_000 })
    // chiusa davvero, non aperta e vuota: il camion dopo la farebbe ricomparire da sola
    assert.equal(await place.evaluate((one) => one?.isConnected), false)
  }, DELIVERY)
})

test('SC-59 e ME-65: di sé si legge che cosa si sta facendo e che cosa si ha in mano; «Fermati» lascia la merce in mano, «Rimetti a posto» la riporta dov’era', async () => {
  await inShop(async (page) => {
    // fermo e a mani vuote non c'è niente da premere
    assert.deepEqual([await openOwner(page), await card(page).locator('footer').count()], [['Tu', 'Non stai facendo niente.', 'In mano', 'Niente'], 0])
    await look(page, '0')
    await openDock(page)
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await pauseAt(page, 'Qui ci sono 3 colli.')
    assert.deepEqual(await openOwner(page), ['Tu', 'Stai portando in magazzino: Spaghetti.', 'In mano', 'Spaghetti', '20 pezzi', 'Fermati', 'Rimetti a posto'])
    const stop = await whereStill(button(page, 'Fermati')), putBack = await where(button(page, 'Rimetti a posto'))
    // di un clic doppio vale il primo: «Rimetti a posto» non arriva mai sotto il puntatore
    await button(page, 'Fermati').dblclick({ delay: 40 })
    await card(page).getByText('Non stai facendo niente.').waitFor()
    await page.waitForTimeout(300)
    assert.deepEqual([await lines(card(page)), await where(button(page, 'Rimetti a posto'))], [['Tu', 'Non stai facendo niente.', 'In mano', 'Spaghetti', '20 pezzi', 'Rimetti a posto'], putBack])
    await page.keyboard.press('Enter')
    await card(page).getByText('Stai rimettendo a posto: Spaghetti.').waitFor()
    assert.deepEqual([await button(page, 'Rimetti a posto').count(), await where(button(page, 'Fermati'))], [0, stop])
    await page.keyboard.press('Space')
    await card(page).getByText('Niente', { exact: true }).waitFor({ timeout: 10_000 })
    assert.deepEqual([await lines(card(page)), await card(page).locator('footer').count()], [['Tu', 'Non stai facendo niente.', 'In mano', 'Niente'], 0])
    await look(page, '0')
    assert.equal((await openDock(page))[1], 'Qui ci sono 4 colli.')
  }, DELIVERY)
})

test('SC-171 e SC-183: anche in queste schede niente è troppo piccolo, si legge male o si taglia, nella finestra più piccola e nelle due lingue', async () => {
  for (const english of [false, true]) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    for (const openOne of [openDock, openOwner]) {
      await openOne(page, english)
      await resize(page, SMALLEST)
      await settled(page)
      assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
      await resize(page, USUAL)
    }
  }, 'show=full')
  // lo scaffale del retro, con ciò che aspetta allo scarico (ME-46)
  for (const english of [false, true]) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    const read = await openCard(page, english ? 'Small storage rack 1' : 'Scaffale industriale piccolo 1', 16, 2)
    assert.ok(read.includes(english ? 'At the loading dock: 4 crates' : 'Allo scarico: 4 colli'), read.join())
    await resize(page, SMALLEST)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
  }, DELIVERY)
})
