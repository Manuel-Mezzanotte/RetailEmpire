// «Apertura», la finestrella che scende dallo stato del negozio: aprire e chiudere, gli orari, il salto (capitolo 8, SC-133…SC-137). Qui
// rispondono le regole finte, tranne dove è scritto. Quali ore si possono scegliere lo prova slots.test.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { apply } from '../../src/rules'
import { lot } from '../../src/shared/basics'
import { furnishedShop } from '../rules/crowds'
import { resize, whereStill } from './looking'
import { addButton } from './products-page'
import { gameNow, playing, Twins } from './real-shop'
import { button, inShop, lines, open, tablet, withShopPage } from './shop-page'
import { card, openFridge, SMALLEST } from './states'

const state = (page: Page, name: string): Locator => page.locator('header').first().getByRole('button', { name, exact: true })
/** Aspetta la riga dello stato, in cima alla finestrella. */
const says = (page: Page, words: string): Promise<void> => page.getByRole('region', { name: words, exact: true }).waitFor()
const DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
/** Gli orari, un giorno per riga: «Lunedì 08:00–20:00». Sono i nomi delle righe: ciò che c'è disegnato è la stessa cosa, e la guarda la prova di SC-135. */
const week = (page: Page): Promise<string[]> => card(page).getByRole('list').first().getByRole('button').evaluateAll((rows) => rows.map((row) => row.getAttribute('aria-label') ?? ''))
const all = (hours: string): string[] => DAYS.map((day) => `${day} ${hours}`)
const day = (page: Page, name: string): Locator => card(page).getByRole('button', { name: new RegExp(`^${name} `) })
/** Il giorno aperto in grande. */
const opened = (page: Page, name: string): Promise<void> => page.getByRole('region', { name, exact: true }).waitFor()
/** Le fasce scritte nella pagina di un giorno: «08:00–13:00». */
const slots = async (page: Page): Promise<string[]> => Promise.all((await card(page).getByRole('listitem').all()).map(async (row) => (await lines(row)).filter((line) => /^\d\d:\d\d$/.test(line)).join('–')))
/** Quanto si resta aperti, in alto. */
const openFor = async (page: Page): Promise<string> => (await lines(card(page)))[3]
const toWeek = (page: Page): Promise<void> => button(page, 'Indietro: Settimana').click()
const clock = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`
const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
/** Porta un'ora di una fascia a un'altra con «−» e «+», mezz'ora per clic. */
async function pick(page: Page, side: 'Apre' | 'Chiude', from: string, to: string): Promise<void> {
  const by = minutes(to) > minutes(from) ? 30 : -30
  for (let at = minutes(from); at !== minutes(to); at += by) await button(page, `${side} alle ${clock(at)}: mezz’ora ${by > 0 ? 'dopo' : 'prima'}`).click()
}
/** Apre «Apertura» con il negozio chiuso: il tempo è fermo e dentro non c'è nessuno, quindi chiude subito. */
async function closed(page: Page): Promise<void> {
  await page.mouse.move(640, 400)
  await state(page, 'Aperto').click()
  await button(page, 'Chiudi ora').click()
  await says(page, 'Chiuso. Riapre giovedì alle 08:00.')
}

test('SC-133: dallo stato, nella barra in alto, scende l’apertura: il cartello, il pulsante che serve adesso, la settimana e il salto', async () => {
  await inShop(async (page) => {
    await page.mouse.move(640, 400)
    await state(page, 'Aperto').click()
    await says(page, 'Aperto fino alle 20:00.')
    const hours = ['0', '6', '12', '18', '24', ...DAYS.flatMap((name) => [name.slice(0, 3), '8', '20'])], read = async (): Promise<string[]> => (await lines(card(page))).slice(1)
    assert.deepEqual(await read(), ['Aperto', 'Chiude oggi', 'alle 20:00', 'Chiudi ora', ...hours, 'Prima chiudi il negozio.', 'Salta'])
    // il tempo è fermo e non è ancora entrato nessuno: chiude subito. Di un doppio clic vale solo il primo: il secondo cade su «Apri ora», appena comparso lì
    await button(page, 'Chiudi ora').dblclick()
    await says(page, 'Chiuso. Riapre giovedì alle 08:00.')
    await state(page, 'Chiuso').waitFor()
    assert.deepEqual(await read(), ['Chiuso', 'Riapre giovedì', 'alle 08:00', 'Apri ora', ...hours, '05:00', '07:00', '07:30', '08:00', 'Nessun arrivo', 'Nessun lavoro', 'Salta a domani, 08:00'])
    await state(page, 'Chiuso').click()
    await card(page).waitFor({ state: 'detached' })
  })
})

test('SC-28, SC-133: in una finestra bassa e stretta «Apertura» finisce sopra i pulsanti in basso, e dentro scorre', async () => {
  await inShop(async (page) => {
    await resize(page, { width: 1152, height: 620 })
    await state(page, 'Aperto').click()
    const { y, height } = await whereStill(card(page)), below = await whereStill(button(page, 'Finanze'))
    assert.ok(y + height < below.y, `${y + height} e ${below.y}`)
    await button(page, 'Salta').scrollIntoViewIfNeeded()
  })
})

test('SC-134: la riga dello stato dice sempre fino a quando vale, e cambia appena si preme il pulsante', async () => {
  await inShop(async (page) => {
    await closed(page)
    // Invio apre; premuto ancora non chiude
    await page.keyboard.press('Enter')
    await says(page, 'Aperto fino alle 20:00.')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(400)
    await says(page, 'Aperto fino alle 20:00.')
    // con un cliente dentro non è ancora chiuso, e si può riaprire
    await page.keyboard.press('Space')
    await page.waitForTimeout(2_000)
    await button(page, 'Chiudi ora').click()
    await says(page, 'In chiusura. Riapre giovedì alle 08:00.')
    await state(page, 'In chiusura').waitFor()
    await button(page, 'Apri ora').click()
    await says(page, 'Aperto fino alle 20:00.')
  })
})

test('SC-135, SC-06: cliccando un giorno si apre in grande: «Chiuso», le chiusure o «24 ore», e «Copia su tutti» lo ripete; vale subito, anche con le regole vere', async () => {
  for (const how of ['', 'rules=real&game=full-plan']) {
    await inShop(async (page) => {
      const bar = page.locator('header').first().getByRole('button', { name: /^(Aperto|Chiuso)$/ })
      await page.mouse.move(640, 400)
      await bar.click()
      await card(page).waitFor()
      assert.deepEqual(await week(page), all('08:00–20:00'))
      // la pausa del pranzo: una chiusura in mezzo alla giornata, e i suoi bordi si spostano
      await day(page, 'Mercoledì').click()
      await opened(page, 'Mercoledì')
      assert.deepEqual([await openFor(page), await slots(page)], ['Aperto 12 ore', ['08:00–20:00']])
      await button(page, 'Aggiungi una chiusura').click()
      await page.waitForTimeout(300)
      assert.deepEqual([await openFor(page), await slots(page)], ['Aperto 10 ore', ['08:00–13:00', '15:00–20:00']])
      assert.ok((await lines(card(page))).includes('Chiuso 2 ore'))
      await pick(page, 'Chiude', '13:00', '12:00')
      await pick(page, 'Apre', '15:00', '14:30')
      assert.deepEqual([await openFor(page), await slots(page)], ['Aperto 9 ore e 30 minuti', ['08:00–12:00', '14:30–20:00']])
      // Esc torna alla settimana, e un'altra volta chiude
      await page.keyboard.press('Escape')
      assert.deepEqual(await week(page), all('08:00–20:00').with(2, 'Mercoledì 08:00–12:00 14:30–20:00'))
      await day(page, 'Domenica').click()
      await button(page, 'Chiuso').last().click()
      await toWeek(page)
      await day(page, 'Sabato').click()
      await button(page, '24 ore').click()
      assert.equal(await openFor(page), 'Aperto 24 ore')
      await toWeek(page)
      assert.deepEqual((await week(page)).slice(4), ['Venerdì 08:00–20:00', 'Sabato 00:00–24:00', 'Domenica Chiuso'])
      // chi ci ripensa ritrova le sue fasce; una si toglie, e una chiusura anche
      await day(page, 'Mercoledì').click()
      for (const whole of ['24 ore', 'Chiuso']) {
        await button(page, whole).last().click()
        assert.equal(await button(page, whole).last().getAttribute('aria-pressed'), 'true')
        await button(page, whole).last().click()
        assert.deepEqual(await slots(page), ['08:00–12:00', '14:30–20:00'], whole)
      }
      await button(page, 'Togli la chiusura 12:00–14:30').click()
      assert.deepEqual(await slots(page), ['08:00–20:00'])
      await button(page, 'Aggiungi una chiusura').click()
      await button(page, 'Togli l’orario 15:00–20:00').click()
      await button(page, 'Copia su tutti').click()
      assert.deepEqual(await week(page), all('08:00–13:00'))
      // le regole hanno detto di sì: chiusa e riaperta, la finestrella dice lo stesso
      await page.waitForTimeout(400)
      await page.keyboard.press('Escape')
      await card(page).waitFor({ state: 'detached' })
      await bar.click()
      await card(page).waitFor()
      assert.deepEqual(await week(page), all('08:00–13:00'))
    }, how)
  }
})

test('SC-135, PA-58: al massimo tre fasce, che non si toccano: dove non si può andare oltre «−» e «+» sono spenti e dicono perché; l’ultima fascia non si toglie', async () => {
  await inShop(async (page) => {
    const why = (name: string): Promise<string | null> => button(page, name).getAttribute('title'), off = (name: string): Promise<string | null> => button(page, name).getAttribute('aria-disabled')
    await state(page, 'Aperto').click()
    await day(page, 'Lunedì').click()
    assert.deepEqual([await off('Togli l’orario 08:00–20:00'), await why('Togli l’orario 08:00–20:00')], ['true', 'Per chiudere tutto il giorno premi “Chiuso”.'])
    await button(page, 'Aggiungi una chiusura').click()
    await button(page, 'Togli la chiusura 13:00–15:00').waitFor()
    await button(page, 'Aggiungi una chiusura').click()
    await button(page, 'Aggiungi una chiusura').waitFor({ state: 'detached' })
    assert.deepEqual(await slots(page), ['08:00–09:30', '11:00–13:00', '15:00–20:00'])
    // due fasce arrivano a mezz'ora l'una dall'altra e non di più: attaccate sarebbero una sola
    await pick(page, 'Apre', '15:00', '13:30')
    assert.deepEqual([await off('Apre alle 13:30: mezz’ora prima'), await why('Apre alle 13:30: mezz’ora prima')], ['true', 'Più presto non si può.'])
    await button(page, 'Apre alle 13:30: mezz’ora prima').click({ force: true })
    await pick(page, 'Chiude', '20:00', '24:00')
    assert.deepEqual([await off('Chiude alle 24:00: mezz’ora dopo'), await why('Chiude alle 24:00: mezz’ora dopo')], ['true', 'Più tardi non si può.'])
    assert.deepEqual(await slots(page), ['08:00–09:30', '11:00–13:00', '13:30–24:00'])
    await pick(page, 'Apre', '08:00', '00:00')
    assert.equal(await off('Apre alle 00:00: mezz’ora prima'), 'true')
    await toWeek(page)
    assert.equal((await week(page))[0], 'Lunedì 00:00–09:30 11:00–13:00 13:30–24:00')
  })
})

test('SC-135, PA-66: tirando il bordo di un blocco l’ora cambia sotto gli occhi, e vale quando lo si lascia; con Esc torna com’era', async () => {
  await inShop(async (page) => {
    await state(page, 'Aperto').click()
    await day(page, 'Mercoledì').click()
    await opened(page, 'Mercoledì')
    // la linea è lunga un giorno: il blocco dalle 8 alle 20 ne è la metà, e un'ora è un dodicesimo del blocco
    const edges = card(page).locator('.cursor-ew-resize'), from = await whereStill(edges.first()), to = await whereStill(edges.last()), hour = (to.x + to.width - from.x - 16) / 12
    const grab = { x: to.x + to.width / 2, y: to.y + to.height / 2 }
    await page.mouse.move(grab.x, grab.y)
    await page.mouse.down()
    // sono le 10:30, e chiuderebbe alle 10: finché non lo si lascia il negozio resta aperto
    await page.mouse.move(grab.x - 10.1 * hour, grab.y, { steps: 6 })
    assert.deepEqual([await slots(page), await openFor(page)], [['08:00–10:00'], 'Aperto 2 ore'])
    await state(page, 'Aperto').waitFor()
    await page.keyboard.press('Escape')
    // la mano si muove ancora, prima di lasciare il mouse
    await page.mouse.move(grab.x - 4 * hour, grab.y, { steps: 3 })
    assert.deepEqual(await slots(page), ['08:00–20:00'])
    await page.mouse.up()
    await opened(page, 'Mercoledì')
    assert.deepEqual(await slots(page), ['08:00–20:00'], 'lasciato dopo Esc non cambia niente')
    await page.mouse.move(grab.x, grab.y)
    await page.mouse.down()
    await page.mouse.move(grab.x - 10.1 * hour, grab.y, { steps: 6 })
    await page.mouse.up()
    // dentro ci sono dei clienti: comincia a chiudere
    await state(page, 'In chiusura').waitFor()
    await toWeek(page)
    assert.equal((await week(page))[2], 'Mercoledì 08:00–10:00')
    await says(page, 'In chiusura. Riapre giovedì alle 08:00.')
  }, 'rules=real&game=tenth-day')
})

test('SC-135, PA-57, PA-58 e PA-66: «dalle 8 alle 10 aperti, dalle 10 alle 12 chiusi, dalle 12 alle 16 aperti, poi chiuso»: si fa in un giorno solo, si copia su tutti, e il negozio chiude e riapre a quei minuti', async () => {
  const hours = [{ from: 480, to: 600 }, { from: 720, to: 960 }]
  const { state: shop } = furnishedShop(8, ['wall-shelf-large', 2, 4, 1, ['spaghetti', 60]], ['checkout-compact', 8, 9, 1, ['paper-bags', 200]])
  await playing(shop, async (page) => {
    const twins = await Twins.of(page, shop, 12), bar = page.locator('header').first()
    await twins.gives('«Apri ora»', async () => { await state(page, 'Chiuso').click(); await button(page, 'Apri ora').click() }, { do: 'shop.open' })
    await day(page, 'Lunedì').click()
    // cinque scelte: una chiusura, e tre bordi da portare al loro posto
    await button(page, 'Aggiungi una chiusura').click()
    await pick(page, 'Chiude', '13:00', '10:00')
    await pick(page, 'Apre', '15:00', '12:00')
    await pick(page, 'Chiude', '20:00', '16:00')
    assert.deepEqual([await slots(page), await openFor(page)], [['08:00–10:00', '12:00–16:00'], 'Aperto 6 ore'])
    await button(page, 'Copia su tutti').click()
    assert.deepEqual(await week(page), all('08:00–10:00 12:00–16:00'))
    await says(page, 'Aperto fino alle 10:00.')
    await page.waitForTimeout(400)
    assert.deepEqual((await gameNow(page)).shop.week, DAYS.map(() => hours))
    await page.keyboard.press('Escape')
    await page.keyboard.press('Space')
    // l'ora si legge nella barra: a ogni cambio di stato è quella dell'orario
    const change = async (to: RegExp, at: number): Promise<void> => {
      await bar.getByRole('button', { name: to }).waitFor({ timeout: 60_000 })
      const { now } = await gameNow(page), minute = Math.floor(now / 1_000) % 1_440
      // a dodici volte la velocità, fra quando succede e quando lo si legge passa qualche minuto di gioco: mai prima, e mai molto dopo
      assert.ok(minute >= at && minute < at + 12, `${String(to)}: alle ${Math.floor(minute / 60)}:${minute % 60}`)
    }
    await change(/^(In chiusura|Chiuso)/, 600)
    await change(/^Aperto/, 720)
    await change(/^(In chiusura|Chiuso)/, 960)
  })
})

/** Le quattro ore del salto: se sono accese, e quella scelta. */
const jump = (page: Page): Locator => card(page).getByRole('region', { name: 'Salta a', exact: true })
/** Ordina un collo del primo prodotto: con le regole finte arriva mezz'ora dopo. */
async function orderOne(page: Page, product?: string): Promise<void> {
  await button(page, 'Prodotti').click()
  await addButton(page, product).first().click()
  await button(page, 'Guarda e paga').click()
  await button(page, /^Paga /).click()
  await tablet(page, 'Prodotti').getByRole('list', { name: 'Ordini inviati' }).waitFor()
  await page.keyboard.press('Escape')
}

test('SC-136: le quattro ore del salto, dalla più vicina, con quelle passate spente; accanto, che cosa arriva intanto e quanti lavori ci sono; e se non si può, il perché', async () => {
  await inShop(async (page) => {
    // un collo in viaggio
    await orderOne(page)
    await closed(page)
    assert.deepEqual(await lines(jump(page)), ['05:00', '07:00', '07:30', '08:00', 'Arriva 1 collo', 'Nessun lavoro', 'Salta a domani, 08:00'])
    const pressed = async (hour: string): Promise<string | null> => button(page, hour).getAttribute('aria-pressed')
    assert.deepEqual([await pressed('08:00'), await pressed('07:00')], ['true', 'false'])
    await button(page, '07:00').click()
    assert.deepEqual([await pressed('08:00'), await pressed('07:00')], ['false', 'true'])
    await button(page, 'Salta a domani, 07:00').waitFor()
    // si riapre alle 11: tre ore prima sono le 08:00, già passate da un pezzo
    await day(page, 'Mercoledì').click()
    await pick(page, 'Apre', '08:00', '11:00')
    await page.keyboard.press('Escape')
    await says(page, 'Chiuso. Riapre alle 11:00.')
    assert.deepEqual(await Promise.all(['08:00', '10:00', '10:30', '11:00'].map((hour) => button(page, hour).getAttribute('aria-disabled'))), ['true', 'true', null, null])
    await button(page, '08:00').click({ force: true })
    await button(page, 'Salta alle 11:00').waitFor()
    // tutto chiuso: non c'è dove saltare
    await day(page, 'Lunedì').click()
    await button(page, 'Chiuso').last().click()
    await button(page, 'Copia su tutti').click()
    const cannot = card(page).getByRole('region', { name: 'Salta', exact: true })
    await cannot.getByText('Nessuna apertura in programma.').waitFor()
    assert.deepEqual([await lines(cannot), await button(page, 'Salta').getAttribute('aria-disabled')], [['Nessuna apertura in programma.', 'Salta'], 'true'])
  })
})

test('SC-137: mentre il tempo corre si leggono il giorno e l’ora a cui è arrivato; poi, nella stessa finestrella, che cosa è successo intanto', async () => {
  await inShop(async (page) => {
    await orderOne(page)
    await closed(page)
    await button(page, '07:00').click()
    await button(page, 'Salta a domani, 07:00').click()
    await says(page, 'Fino alle 07:00')
    const reached = card(page).locator('p'), seen = new Set<string>()
    // non si chiude e non si fa altro, finché non è arrivato
    assert.equal(await card(page).getByRole('button').count(), 0)
    assert.equal(await page.getByText('Costruisci', { exact: true }).evaluate((node) => !!node.closest('[inert]')), true, 'le barre si possono ancora premere')
    await page.keyboard.press('Escape')
    await page.keyboard.press('1')
    while (await reached.count() === 1 && await card(page).getByRole('progressbar').count() === 1) seen.add((await reached.innerText({ timeout: 1_000 }).catch(() => '')).replaceAll('\u00a0', ' '))
    seen.delete('')
    assert.ok(seen.size >= 5 && [...seen].every((text) => /^(Mercoledì|Giovedì) \d\d:\d\d$/.test(text)), [...seen].join(', '))
    await says(page, 'Giovedì 07:00')
    assert.equal(await tablet(page).count(), 0)
    const read = await lines(card(page))
    assert.deepEqual(read.slice(0, 2), ['Giovedì 07:00', 'Arrivato'])
    assert.equal(read[3], '1 collo')
    assert.ok(read.includes('Avvisi') && read.some((line) => line.startsWith('È arrivato 1 collo')), read.join(' | '))
    // da un avviso si va dove porta, e indietro si ritrova il riepilogo
    await card(page).getByRole('button', { name: /^È arrivato 1 collo/ }).click()
    await tablet(page, 'Prodotti').waitFor()
    await button(page, 'Indietro: Giovedì 07:00').click()
    await says(page, 'Giovedì 07:00')
    await page.keyboard.press('Escape')
    await card(page).waitFor({ state: 'detached' })
    // era in pausa, e ci resta (PA-83)
    await button(page, 'Fai ripartire').waitFor()
  })
})

/** Le partite pronte cominciano alle 11:00 di lunedì, con quattro colli allo scarico e il camion che entra con altri due. */
const REAL = 'rules=real&game=first-delivery'

test('SC-136, PA-78: se l’ora che si era scelta passa mentre si guarda, si torna a quella di apertura', async () => {
  await withShopPage('/dev/ui/shop', async (page) => {
    await page.clock.install()
    await open(page)
    await closed(page)
    await day(page, 'Mercoledì').click()
    await pick(page, 'Apre', '08:00', '11:00')
    await page.keyboard.press('Escape')
    // sono le 10:00: si sceglie mezz'ora prima di aprire, e poi si lascia correre il tempo. Prima si aspetta che le ore siano quelle nuove: finché
    // l'ultimo «+» non è arrivato alle regole si apre alle 10:30, e cliccando le ore si sposterebbero sotto il mouse
    await button(page, '11:00').waitFor()
    await button(page, '10:30').click()
    await button(page, 'Salta alle 10:30').waitFor()
    await page.keyboard.press('Space')
    await page.clock.runFor(36_000)
    await button(page, 'Salta alle 11:00').waitFor()
    assert.deepEqual([await button(page, '11:00').getAttribute('aria-pressed'), await button(page, '10:30').getAttribute('aria-pressed'), await button(page, '10:30').getAttribute('aria-disabled')], ['true', 'false', 'true'])
  })
})

/**
 * Ferma il salto a metà: del salto la pagina riceve la prima notizia, le altre aspettano `__resume`. Una notte dura meno di un secondo, e i
 * tasti arriverebbero a salto finito. `__over` dice che le regole hanno già finito e la pagina non lo sa: è il momento peggiore, perché un
 * comando mandato lì vale subito. È un testo perché `tsx` cambia le funzioni, e nella pagina non girano.
 */
const HOLD_SKIP = `(() => {
  const post = Worker.prototype.postMessage
  Worker.prototype.postMessage = function (...given) {
    Worker.prototype.postMessage = post
    const hear = this.onmessage, held = []
    let holds = false
    this.onmessage = (event) => {
      if (holds) {
        held.push(event)
        window.__over ||= event.data.kind === 'snapshot'
        return
      }
      holds = event.data.kind === 'skipping'
      hear.call(this, event)
    }
    window.__resume = () => {
      this.onmessage = hear
      for (const event of held) hear.call(this, event)
      return holds
    }
    post.apply(this, given)
  }
})()`

test('SC-136, SC-137: con le regole vere una notte intera passa in pochi secondi; intanto nessun tasto fa niente, e alla fine il gioco è ancora in pausa', async () => {
  await inShop(async (page) => {
    await state(page, 'Chiuso').click()
    assert.deepEqual((await lines(jump(page))).slice(4), ['Arrivano 2 colli', 'Nessun lavoro', 'Salta a domani, 08:00'])
    await page.evaluate(HOLD_SKIP)
    const start = Date.now()
    await button(page, 'Salta a domani, 08:00').click()
    await says(page, 'Fino alle 08:00')
    await page.waitForFunction(() => Reflect.get(window, '__over') === true)
    for (const key of ['Space', '1', '2', 'n', 'Escape', 'Enter']) await page.keyboard.press(key)
    await says(page, 'Fino alle 08:00')
    assert.ok(await page.evaluate('window.__resume()'), 'il salto non è mai stato fermo')
    await says(page, 'Martedì 08:00')
    // dodici ore in cinque secondi al massimo (PA-84): da lunedì alle 11 sono ventuno
    assert.ok(Date.now() - start < 8_750, `ci ha messo ${Date.now() - start} ms`)
    assert.deepEqual([await tablet(page).count(), await tablet(page, 'Prodotti').count(), await card(page).count()], [0, 0, 1])
    assert.deepEqual((await lines(card(page))).slice(0, 6), ['Martedì 08:00', 'Arrivato', 'Penne', '1 collo', 'Farina', '1 collo'])
    const bar = page.locator('header').first()
    await bar.getByText('Martedì 08:00').waitFor()
    await bar.getByText('In pausa').waitFor()
    // nella campana resta solo ciò che nel riepilogo non c'era: i colli di tutto il giorno, che sono di più. Il riso non si è ancora mai venduto, e non manca (SC-131, SQ-156)
    await page.keyboard.press('Escape')
    await card(page).waitFor({ state: 'detached' })
    await bar.getByRole('button', { name: 'Avvisi: 1 da leggere' }).waitFor()
  }, REAL)
})

test('SC-136: se il giorno dopo è chiuso si salta a quello dopo ancora, e il pulsante dice quale; ciò che arriva intanto è nel riepilogo', async () => {
  await inShop(async (page) => {
    // un collo che arriva alle 13:00
    await orderOne(page, 'Spaghetti')
    await state(page, 'Chiuso').click()
    await day(page, 'Martedì').click()
    await button(page, 'Chiuso').last().click()
    await page.keyboard.press('Escape')
    await jump(page).getByText('Arrivano 3 colli').waitFor()
    await button(page, 'Salta a mercoledì, 08:00').click()
    await says(page, 'Fino a mercoledì 08:00')
    await page.getByRole('region', { name: 'Mercoledì 08:00', exact: true }).waitFor({ timeout: 19_000 })
    const read = await lines(card(page))
    assert.deepEqual(read.slice(0, 8), ['Mercoledì 08:00', 'Arrivato', 'Penne', '1 collo', 'Farina', '1 collo', 'Spaghetti', '1 collo'])
    assert.ok(['Il conto di lunedì è pronto', 'Il conto di martedì è pronto'].every((line) => read.includes(line)), read.join(' | '))
  }, REAL)
})

test('SC-133, SC-170: nella finestra più bassa, anche con tre righe accanto alle ore, il salto sta fermo in fondo e i sette giorni gli scorrono sopra, nelle due lingue', async () => {
  const { state: shop } = furnishedShop(8, ['checkout-compact', 8, 9, 1, ['paper-bags', 200]])
  // un collo in viaggio e un arredo che arriva: nel salto si legge anche che cosa ci sarà da montare
  for (const command of [{ do: 'goods.order', lines: [{ product: 'rice', crates: 1 }], cost: 2_200 }, { do: 'furniture.buy', model: 'wall-shelf-small', place: { ...lot(4, 4), facing: 2 }, cost: 15_000 }] as const) assert.deepEqual(apply(shop, command).ok, true, command.do)
  await playing(shop, async (page) => {
    await resize(page, SMALLEST)
    for (const [language, name] of [['Italiano', 'Chiuso'], ['English', 'Closed']] as const) {
      await page.getByRole('button', { name: language, exact: true }).evaluate((one: HTMLElement) => one.click())
      await state(page, name).click()
      const list = card(page).getByRole('list').first()
      await list.getByRole('button').nth(6).scrollIntoViewIfNeeded()
      const last = await whereStill(list.getByRole('button').nth(6)), skip = await whereStill(card(page).getByRole('region').first())
      assert.equal(await list.getByRole('button').count(), 7)
      assert.equal(await card(page).getByRole('region').first().getByRole('listitem').count(), 3)
      assert.ok(last.y + last.height <= skip.y, `${language}: ${JSON.stringify({ last, skip })}`)
      await page.keyboard.press('Escape')
      await card(page).waitFor({ state: 'detached' })
    }
  })
})

test('SC-30: «Premi Spazio per cominciare» non si legge mentre una finestra è aperta, e torna quando si chiude; con un arredo in mano resta', async () => {
  await inShop(async (page) => {
    const begin = page.getByText('Premi Spazio per cominciare', { exact: true })
    await begin.waitFor()
    for (const [name, show, shown] of [
      ['l’apertura', () => state(page, 'Aperto').click(), card(page)], ['gli avvisi', () => page.keyboard.press('n'), page.getByRole('region', { name: 'Avvisi' })],
      ['il tablet', () => page.keyboard.press('1'), tablet(page)], ['una scheda', () => openFridge(page), card(page)],
    ] as const) {
      await show()
      await shown.waitFor()
      assert.equal(await begin.count(), 0, `si legge sotto ${name}`)
      await page.keyboard.press('Escape')
      await shown.waitFor({ state: 'detached' })
      await begin.waitFor()
    }
    await page.keyboard.press('1')
    await tablet(page).getByRole('listitem').first().getByRole('button', { name: 'Compra' }).click()
    await tablet(page).waitFor({ state: 'detached' })
    await begin.waitFor()
  })
})
