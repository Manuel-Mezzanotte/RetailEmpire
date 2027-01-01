// Le schede dello scarico, del camion e del proprietario (capitolo 8, SC-59). Con le regole vere, sulla mappa piatta, nella partita pronta
// `first-delivery`: alle 11:00 ci sono quattro colli allo scarico, tre scaffali vuoti nel retro, e un camion che sta entrando.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { BAGS, DELIVERY, FULL, openCard } from './cards-tools'
import { cutWhenLonger, hardToRead, resize, settled, tabTo, tooSmall, where, whereStill } from './looking'
import { button, inShop, lines, tablet } from './shop-page'
import { card, SMALLEST, USUAL } from './states'

const spots = (page: Page): Locator => card(page).getByRole('listitem')
/** Che cosa c'è nei sei posti: il prodotto, o «Libero». */
const inSpots = async (page: Page): Promise<string[]> => (await spots(page).allInnerTexts()).map((text) => text.split('\n')[0])
/** Dove sta una cosa, al punto: due scritte di forma diversa possono essere alte un sessantesimo di punto in più, e quello non si vede. */
const at = async (thing: Locator) => Object.fromEntries(Object.entries(await whereStill(thing)).map(([name, points]) => [name, Math.round(points)]))
/** Il pulsante blu, o la riga che ne prende il posto mentre il lavoro si fa (SC-57). */
const STORING = 'La stai già portando dentro.'
const storing = (page: Page): Locator => card(page).locator('.tile').filter({ hasText: STORING })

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
 * Preme Spazio appena allo scarico i posti liberi sono tanti così. Lo fa la pagina, e non la prova: con il computer occupato la prova arriva un
 * secondo dopo, e il proprietario è già in fondo al negozio, dove la vista non lo può più mettere in mezzo. Se non succede in venti secondi lo dice:
 * una prova che aspetta per sempre ferma anche tutte quelle dopo.
 */
const pauseWithFree = (page: Page, wanted: number): Promise<void> => page.evaluate(async (wanted) => {
  for (const start = performance.now(); [...document.querySelectorAll('section[aria-labelledby] li')].filter((spot) => spot.textContent?.startsWith('Libero')).length !== wanted;) {
    if (performance.now() - start > 20_000) throw new Error(`allo scarico i posti liberi non sono mai ${wanted}`)
    await new Promise((done) => requestAnimationFrame(done))
  }
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }))
}, wanted)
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
      'Scarico', 'Latte fresco', '24 pezzi', 'Latte fresco', '6 pezzi', 'Riso', '10 pezzi', 'Penne', '24 pezzi', 'Farina', '7 pezzi', 'Libero', 'posto vuoto',
      // che cosa conta non si vede, ma chi ascolta lo sente
      'In magazzino', 'libero il 25%', 'La merce in viaggio conta come già arrivata.', 'Porta in magazzino', 'Aggiungi uno scaffale',
    ])
    const boxes = await Promise.all((await spots(page).all()).map(where)), [first] = boxes
    // tre per riga; un posto libero è grande come gli altri
    assert.deepEqual(boxes.map(({ y }) => y === first.y), [true, true, true, false, false, false])
    assert.deepEqual(boxes.slice(3).map(({ x }) => x), boxes.slice(0, 3).map(({ x }) => x))
    assert.deepEqual(new Set(boxes.map(({ height }) => height)).size, 1)
  }, 'show=full')
})

test('SC-59: nella finestra più piccola, e nelle due lingue, quanto posto resta sta su una riga sola, con la barra in mezzo; fermandoci il mouse, o arrivandoci con Tab, si legge che cosa conta', async () => {
  for (const [english, name, room, says] of [[false, 'In magazzino', 'libero il 25%', 'La merce in viaggio conta come già arrivata.'], [true, 'In the stockroom', '25% free', 'Goods on their way count as already here.']] as const) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    await openDock(page, english)
    await resize(page, SMALLEST)
    const tile = card(page).locator('.tile').filter({ hasText: room }), box = await whereStill(tile)
    const [left, bar, right] = await Promise.all([tile.getByText(name, { exact: true }), tile.locator('span[aria-hidden]').first(), tile.getByText(room, { exact: true })].map(where))
    assert.ok(bar.width >= 32 && left.x > box.x && left.x + left.width <= bar.x && bar.x + bar.width <= right.x && right.x + right.width < box.x + box.width, JSON.stringify({ box, left, bar, right }))
    assert.deepEqual([left.height < 30, right.height < 30], [true, true])
    const number = tile.locator('[title]'), told = tile.getByText(says, { exact: true })
    assert.deepEqual([await number.getAttribute('title'), (await where(told)).width <= 1], [says, true])
    await tabTo(page, `${room}${says}`)
    const { x, y, width, height } = await where(told), inside = await where(card(page))
    assert.ok(width > 150 && x >= inside.x && x + width <= inside.x + inside.width && y >= inside.y && y + height <= box.y, JSON.stringify({ x, y, width, height, inside, box }))
    // e niente ci sta sopra
    assert.equal(await told.evaluate((node) => { const at = node.getBoundingClientRect(); return [0.1, 0.5, 0.9].every((part) => document.elementFromPoint(at.left + at.width * part, at.top + at.height / 2) === node) }), true, 'qualcosa la copre')
    await page.keyboard.press('Tab')
    assert.ok((await where(told)).width <= 1, 'andando avanti resta lì')
  }, 'show=full')
})

test('SC-57 e SC-59: «Porta in magazzino», o Invio, manda il proprietario; i colli spariscono uno alla volta e la scheda non si muove; ciò che non ha un posto resta, e si legge perché', async () => {
  await inShop(async (page) => {
    await openDock(page)
    // nella finestra più piccola un motivo lungo sta dentro l'altezza del pulsante
    await resize(page, SMALLEST)
    const all = async () => ({ card: await at(card(page)), spots: await Promise.all((await spots(page).all()).map(at)), next: await at(button(page, 'Aggiungi uno scaffale')) })
    const before = await all(), pressing = await at(button(page, 'Porta in magazzino'))
    await page.keyboard.press('Enter')
    await storing(page).waitFor()
    // la riga prende il posto del pulsante, ed è alta come lui
    assert.deepEqual([await button(page, 'Porta in magazzino').count(), await at(storing(page)), await all()], [0, pressing, before])
    await page.keyboard.press('Space')
    // porta un collo per volta, dal primo posto (ME-46): prima gli spaghetti
    await spots(page).filter({ hasText: 'Libero' }).nth(2).waitFor({ timeout: 10_000 })
    assert.deepEqual(await inSpots(page), ['Libero', 'Spaghetti', 'Riso', 'Latte fresco', 'Libero', 'Libero'])
    // il latte vuole un arredo freddo, e nel retro non c'è
    await storing(page).waitFor({ state: 'detached', timeout: 30_000 })
    assert.deepEqual(await inSpots(page), ['Libero', 'Libero', 'Libero', 'Latte fresco', 'Libero', 'Libero'])
    assert.equal(await button(page, 'Porta in magazzino').isEnabled(), false)
    assert.deepEqual((await lines(card(page))).slice(-3), ['Porta in magazzino', 'Latte fresco: serve uno scaffale refrigerato', 'Aggiungi uno scaffale'])
    assert.deepEqual([await all(), await at(button(page, 'Porta in magazzino'))], [before, pressing], 'la scheda si è mossa da sola')
  }, DELIVERY)
})

test('ME-46: anche la scheda di uno scaffale del retro dice quanti colli aspettano allo scarico, e il suo pulsante blu è «Porta in magazzino»; dato un modulo a un prodotto che è lì, ci va da solo; la scheda non si muove', async () => {
  const RACK = 'Scaffale industriale piccolo 1', store = (page: Page): Locator => button(page, 'Porta in magazzino')
  await inShop(async (page) => {
    // i due moduli sono vuoti: ognuno ha già il suo «Metti un prodotto»
    assert.deepEqual(await openCard(page, RACK, 16, 2), [RACK, 'Metti un prodotto', 'Metti un prodotto', '4 colli allo scarico', 'Porta in magazzino', 'Sposta', 'Pagato 260 €', 'Vendi'])
    await button(page, 'Metti un prodotto, primo modulo').click()
    await card(page).getByRole('group', { name: 'Che cosa ci metti?' }).getByRole('button', { name: /^Riso/ }).click()
    await card(page).getByText('Solo questo').waitFor()
    // il riso è lì fuori: con Invio si manda subito qualcuno a prenderlo
    const all = async () => [await at(card(page)), ...await Promise.all([button(page, 'Cambia prodotto'), button(page, 'Sposta'), button(page, 'Vendi')].map(at))]
    const before = await all(), pressing = await at(store(page))
    await page.keyboard.press('Enter')
    await storing(page).waitFor()
    assert.deepEqual([await store(page).count(), await at(storing(page)), await all()], [0, pressing, before])
    await page.keyboard.press('Space')
    await storing(page).waitFor({ state: 'detached', timeout: 40_000 })
    // il riso è andato da solo nel suo modulo (ME-40), e le penne del camion in quello libero; il latte vuole uno scaffale freddo, che non c'è
    assert.deepEqual(await lines(card(page)), [
      RACK, 'Riso', '10 su 100', 'Solo questo', 'Penne', '24 su 100', 'Riso', '3,00 €', '1 collo allo scarico', 'Porta in magazzino', 'Latte fresco: serve uno scaffale refrigerato',
      'Cambia prodotto', 'Sposta', 'Pagato 260 €', 'Vendi',
    ])
    assert.deepEqual([await store(page).isEnabled(), await at(store(page))], [false, pressing], 'il pulsante si è mosso da solo')
    assert.deepEqual(await all(), before, 'la scheda si è mossa da sola')
  }, DELIVERY)
  // qui c'è posto per tutto: lo scarico si svuota mentre la si guarda, il pulsante si spegne e lo dice, e niente si sposta
  await inShop(async (page) => {
    assert.deepEqual((await openCard(page, RACK, 16, 2)).slice(3), ['2 colli allo scarico', 'Porta in magazzino', 'Sposta', 'Pagato 260 €', 'Vendi'])
    const all = async () => [await at(card(page)), ...await Promise.all([store(page), button(page, 'Vendi')].map(at))], before = await all()
    await store(page).click()
    await page.keyboard.press('Space')
    await card(page).getByText('0 colli allo scarico').waitFor({ timeout: 30_000 })
    await storing(page).waitFor({ state: 'detached', timeout: 30_000 })
    assert.deepEqual(await lines(card(page)), [
      RACK, 'Buste di carta', '100 su 1.000', 'Riso', '10 su 100', '0 colli allo scarico', 'Porta in magazzino', 'Allo scarico non c’è niente', 'Cambia prodotto', 'Sposta', 'Pagato 260 €', 'Vendi',
    ])
    assert.deepEqual(await all(), before, 'la scheda si è mossa da sola')
  }, BAGS)
  // con lo scarico vuoto non c'è niente da portare, e non si legge niente
  await inShop(async (page) => assert.doesNotMatch((await openCard(page, RACK, 16, 2)).join(), /scarico|Porta in magazzino/), FULL)
})

test('SC-162: «Aggiungi uno scaffale» apre Costruisci già su «Magazzino», qualunque cosa si guardasse prima; se nel retro non ce n’è ancora uno lo fa anche Invio', async () => {
  const categories = (page: Page): Locator => tablet(page).getByRole('navigation', { name: 'Categorie' })
  /** La categoria aperta, e ciò che ci si trova. */
  const category = async (page: Page): Promise<string[]> => {
    await tablet(page).getByRole('listitem').first().waitFor()
    return [...await categories(page).locator('[aria-current]').allInnerTexts(), await tablet(page).getByRole('listitem').first().getByRole('button').first().innerText()]
  }
  await inShop(async (page) => {
    await page.keyboard.press('1')
    await categories(page).getByRole('button', { name: 'Casse' }).click()
    assert.deepEqual(await category(page), ['Casse', 'Cassa compatta'])
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await openDock(page)
    await button(page, 'Aggiungi uno scaffale').click()
    await tablet(page).waitFor()
    assert.deepEqual([await category(page), await card(page).count()], [['Magazzino', 'Scaffale industriale piccolo'], 0])
    // con il «‹» si torna alla scheda (SC-04)
    await button(page, 'Indietro: Scarico').click()
    assert.equal((await lines(card(page)))[0], 'Scarico')
  }, 'show=full')
  await inShop(async (page) => {
    const read = await openDock(page)
    // di blu c'è lui solo: portare la merce in un magazzino che non c'è non si può
    assert.deepEqual(read.slice(-3), ['posto vuoto', 'Nel retro non c’è ancora uno scaffale: la merce resta allo scarico.', 'Aggiungi uno scaffale'])
    await page.keyboard.press('Enter')
    await tablet(page).waitFor()
    assert.deepEqual(await category(page), ['Magazzino', 'Scaffale industriale piccolo'])
  }, 'show=empty')
})

test('SC-59 e SC-37: del camion si legge che cosa porta; quando se ne va la sua scheda si chiude da sola', async () => {
  await inShop(async (page) => {
    // entra in un minuto di gioco, cioè in un secondo: poi si ferma il tempo, e lui sta fermo lì
    await page.keyboard.press('Space')
    await page.waitForTimeout(1_500)
    await page.keyboard.press('Space')
    assert.deepEqual(await openCard(page, 'Camion', 22, 10), ['Camion', '2 colli', 'Penne', '24 pezzi', 'Farina', '12 pezzi'])
    await resize(page, SMALLEST)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
    const place = await card(page).evaluateHandle((one) => one.parentElement)
    await page.keyboard.press('Space')
    // scarica per mezz'ora di gioco, cioè trenta secondi
    await card(page).waitFor({ state: 'detached', timeout: 60_000 })
    // chiusa davvero, non aperta e vuota: il camion dopo la farebbe ricomparire da sola
    assert.equal(await place.evaluate((one) => one?.isConnected), false)
  }, DELIVERY)
})

test('SC-59 e ME-65: di sé si legge che cosa si sta facendo e che cosa si ha in mano; «Fermati» lascia la merce in mano, «Rimetti a posto» la riporta dov’era', async () => {
  await inShop(async (page) => {
    // fermo e a mani vuote non c'è niente da premere
    assert.deepEqual(await openOwner(page), ['Tu', 'Non stai facendo niente', 'Mani vuote'])
    await look(page, '0')
    await openDock(page)
    assert.deepEqual(await inSpots(page), ['Spaghetti', 'Spaghetti', 'Riso', 'Latte fresco', 'Libero', 'Libero'])
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    // il primo collo di spaghetti è in mano sua: i posti liberi sono tre
    await pauseWithFree(page, 3)
    assert.deepEqual(await openOwner(page), ['Tu', 'Stai portando in magazzino', 'Spaghetti', 'Spaghetti', '20 pezzi', 'in mano', 'Fermati', 'Rimetti a posto'])
    const stop = await whereStill(button(page, 'Fermati')), putBack = await where(button(page, 'Rimetti a posto'))
    // di un clic doppio vale il primo: «Rimetti a posto» non arriva mai sotto il puntatore
    await button(page, 'Fermati').dblclick({ delay: 40 })
    await card(page).getByText('Non stai facendo niente').waitFor()
    await page.waitForTimeout(300)
    assert.deepEqual(await lines(card(page)), ['Tu', 'Non stai facendo niente', 'Spaghetti', '20 pezzi', 'in mano', 'Rimetti a posto'])
    // diventa quello blu, nello stesso posto
    assert.deepEqual(await where(button(page, 'Rimetti a posto')), putBack)
    await page.keyboard.press('Enter')
    await card(page).getByText('Stai rimettendo a posto').waitFor()
    assert.deepEqual([await button(page, 'Rimetti a posto').count(), await where(button(page, 'Fermati'))], [0, stop])
    await page.keyboard.press('Space')
    await card(page).getByText('Mani vuote').waitFor({ timeout: 10_000 })
    assert.deepEqual(await lines(card(page)), ['Tu', 'Non stai facendo niente', 'Mani vuote'])
    await look(page, '0')
    // è di nuovo allo scarico, tutto intero, e nel suo posto
    assert.deepEqual((await openDock(page)).slice(1, 9), ['Spaghetti', '20 pezzi', 'Spaghetti', '20 pezzi', 'Riso', '10 pezzi', 'Latte fresco', '24 pezzi'])
  }, DELIVERY)
})

test('SC-231 e SC-59: sotto «Dopo» ci sono i lavori che aspettano; la ✕ ne toglie uno, anche con un doppio clic, e cliccandone un altro lo si fa subito', async () => {
  await inShop(async (page) => {
    await openOwner(page)
    const jobs = card(page).getByRole('list', { name: 'Dopo' }).getByRole('listitem'), count = (many: number): Promise<void> => card(page).getByText(`${many} lavori`, { exact: true }).waitFor(), before = await jobs.allInnerTexts()
    await count(before.length)
    await jobs.first().getByRole('button', { name: /^Togli dalla lista/ }).dblclick({ delay: 40 })
    await count(before.length - 1)
    await page.waitForTimeout(300)
    assert.deepEqual(await jobs.allInnerTexts(), before.slice(1))
    await jobs.nth(1).getByRole('button').first().click()
    // quello di prima aspetta, e per primo; quello cliccato non aspetta più
    await jobs.nth(1).filter({ hasText: before[1] }).waitFor()
    assert.deepEqual((await jobs.allInnerTexts()).slice(1), before.slice(1).toSpliced(1, 1))
  }, 'tasks=6')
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
    assert.ok(read.includes(english ? '4 crates at the loading dock' : '4 colli allo scarico'), read.join())
    await resize(page, SMALLEST)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
  }, DELIVERY)
})
