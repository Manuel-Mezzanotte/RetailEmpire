// «Apertura», la finestrella che scende dallo stato del negozio: aprire e chiudere, gli orari, il salto (capitolo 8, SC-133…SC-137). Qui
// rispondono le regole finte, tranne dove è scritto. Quali ore si possono scegliere lo prova slots.test.ts.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { button, inShop, lines, tablet } from './shop-page'
import { card } from './states'

const state = (page: Page, name: string): Locator => page.locator('header').first().getByRole('button', { name, exact: true })
/** Aspetta la riga dello stato, in cima alla finestrella. */
const says = (page: Page, words: string): Promise<void> => page.getByRole('region', { name: words, exact: true }).waitFor()
const DAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica']
/** Gli orari, un giorno per riga: «Lunedì 08:00–20:00». */
const week = async (page: Page): Promise<string[]> => Promise.all((await card(page).getByRole('list').first().getByRole('listitem').all()).map(async (row) => (await lines(row)).join(' ')))
const all = (hours: string): string[] => DAYS.map((day) => `${day} ${hours}`)
const day = (page: Page, name: string): Locator => page.getByRole('button', { name: new RegExp(`^${name}`) })
/** Le fasce che si leggono nella pagina di un giorno. */
const slots = async (page: Page): Promise<string[]> => Promise.all((await card(page).getByRole('listitem').all()).map(async (row) => (await lines(row)).join(' ')))
async function pick(page: Page, side: 'Dalle' | 'alle', slot: number, time: string): Promise<void> {
  await card(page).getByRole('listitem').nth(slot).getByRole('combobox', { name: side, exact: true }).click()
  await page.getByRole('option', { name: time, exact: true }).click()
  await page.getByRole('option').first().waitFor({ state: 'detached' })
}
/** Apre «Apertura» con il negozio chiuso: il tempo è fermo e dentro non c'è nessuno, quindi chiude subito. */
async function closed(page: Page): Promise<void> {
  await page.mouse.move(640, 400)
  await state(page, 'Aperto').click()
  await button(page, 'Chiudi ora').click()
  await says(page, 'Chiuso. Riapre giovedì alle 08:00.')
}

test('SC-133: dallo stato, nella barra in alto, scende l’apertura: la riga dello stato, il pulsante che serve adesso, gli orari e il salto', async () => {
  await inShop(async (page) => {
    await page.mouse.move(640, 400)
    await state(page, 'Aperto').click()
    await says(page, 'Aperto fino alle 20:00.')
    assert.deepEqual(await lines(card(page)), ['Aperto fino alle 20:00.', 'Chiudi ora', 'Orari', ...DAYS.flatMap((name) => [name, '08:00–20:00']), 'Prima chiudi il negozio.', 'Salta'])
    // il tempo è fermo e non è ancora entrato nessuno: chiude subito. Di un doppio clic vale solo il primo: il secondo cade su «Apri ora», appena comparso lì
    await button(page, 'Chiudi ora').dblclick()
    await says(page, 'Chiuso. Riapre giovedì alle 08:00.')
    await state(page, 'Chiuso').waitFor()
    assert.deepEqual((await lines(card(page))).slice(0, 3), ['Chiuso. Riapre giovedì alle 08:00.', 'Apri ora', 'Orari'])
    await state(page, 'Chiuso').click()
    await card(page).waitFor({ state: 'detached' })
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

test('SC-135, SC-06: cliccando un giorno si scelgono «Chiuso», le fasce o «24 ore», e «Copia su tutti» lo ripete; vale subito, anche con le regole vere', async () => {
  for (const how of ['', 'rules=real&game=full-plan']) {
    await inShop(async (page) => {
      await page.mouse.move(640, 400)
      await page.locator('header').first().getByRole('button', { name: /^(Aperto|Chiuso)$/ }).click()
      await card(page).waitFor()
      assert.deepEqual(await week(page), all('08:00–20:00'))
      // la pausa del pranzo: si accorcia la mattina e si aggiunge il pomeriggio
      await day(page, 'Mercoledì').click()
      await page.getByRole('region', { name: 'Mercoledì' }).waitFor()
      assert.deepEqual(await slots(page), ['Dalle 08:00 alle 20:00'])
      await pick(page, 'alle', 0, '13:00')
      await button(page, 'Aggiungi una fascia').click()
      await page.waitForTimeout(300)
      assert.deepEqual(await slots(page), ['Dalle 08:00 alle 13:00', 'Dalle 15:00 alle 20:00'])
      // le ore che farebbero toccare due fasce non si possono scegliere
      await card(page).getByRole('combobox', { name: 'Dalle', exact: true }).nth(1).click()
      assert.equal(await page.getByRole('option').first().innerText(), '13:30')
      // Esc chiude una cosa per volta: l'elenco, il giorno, la finestrella
      await page.keyboard.press('Escape')
      await page.getByRole('option').first().waitFor({ state: 'detached' })
      await page.getByRole('region', { name: 'Mercoledì' }).waitFor()
      await page.keyboard.press('Escape')
      assert.deepEqual(await week(page), all('08:00–20:00').with(2, 'Mercoledì 08:00–13:00 15:00–20:00'))
      await day(page, 'Domenica').click()
      await button(page, 'Chiuso').last().click()
      await button(page, 'Indietro: Orari').click()
      await day(page, 'Sabato').click()
      await button(page, '24 ore').click()
      assert.equal(await card(page).getByRole('combobox').count(), 0)
      await button(page, 'Indietro: Orari').click()
      assert.deepEqual((await week(page)).slice(4), ['Venerdì 08:00–20:00', 'Sabato 24 ore', 'Domenica chiuso'])
      // chi ci ripensa ritrova le sue fasce, e una si toglie
      await day(page, 'Mercoledì').click()
      await button(page, '24 ore').click()
      await button(page, 'A orario').click()
      assert.equal((await slots(page)).length, 2)
      await button(page, 'Togli la fascia 15:00–20:00').click()
      await button(page, 'Copia su tutti').click()
      assert.deepEqual(await week(page), all('08:00–13:00'))
      // le regole hanno detto di sì: chiusa e riaperta, la finestrella dice lo stesso
      await page.waitForTimeout(400)
      await page.keyboard.press('Escape')
      await card(page).waitFor({ state: 'detached' })
      await page.locator('header').first().getByRole('button', { name: /^(Aperto|Chiuso)$/ }).click()
      await card(page).waitFor()
      assert.deepEqual(await week(page), all('08:00–13:00'))
    }, how)
  }
})

test('SC-136: le quattro ore del salto, con quelle passate spente; sotto, che cosa arriva intanto e che cosa resta da montare; e se non si può, il perché', async () => {
  await inShop(async (page) => {
    // un collo e un arredo in viaggio
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').getByRole('listitem').first().getByRole('button', { name: '+1 collo' }).click()
    await button(page, 'Guarda e paga').click()
    await button(page, /^Paga /).click()
    await tablet(page, 'Prodotti').getByRole('table').waitFor()
    await page.keyboard.press('Escape')
    await closed(page)
    const jump = card(page).locator('footer')
    assert.deepEqual(await lines(jump), ['Salta a', '08:00', '07:30', '07:00', '05:00', 'Intanto arriva 1 collo.', 'Salta a domani, 08:00'])
    await button(page, '07:00').click()
    assert.equal(await button(page, '07:00').getAttribute('aria-pressed'), 'true')
    await button(page, 'Salta a domani, 07:00').waitFor()
    // si riapre alle 11: tre ore prima sono le 08:00, già passate da un pezzo
    await day(page, 'Mercoledì').click()
    await pick(page, 'Dalle', 0, '11:00')
    await page.keyboard.press('Escape')
    await says(page, 'Chiuso. Riapre alle 11:00.')
    assert.deepEqual(await Promise.all(['11:00', '10:30', '10:00', '08:00'].map((hour) => button(page, hour).getAttribute('aria-disabled'))), [null, null, 'true', 'true'])
    await button(page, '08:00').click({ force: true })
    await button(page, 'Salta alle 11:00').waitFor()
    // tutto chiuso: non c'è dove saltare
    await day(page, 'Lunedì').click()
    await button(page, 'Chiuso').last().click()
    await button(page, 'Copia su tutti').click()
    await jump.getByText('Nessuna apertura in programma.').waitFor()
    assert.deepEqual([await lines(jump), await button(page, 'Salta').getAttribute('aria-disabled')], [['Nessuna apertura in programma.', 'Salta'], 'true'])
  })
})

test('SC-137: mentre il tempo corre si leggono il giorno e l’ora a cui è arrivato; poi, nella stessa finestrella, che cosa è successo intanto', async () => {
  await inShop(async (page) => {
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').getByRole('listitem').first().getByRole('button', { name: '+1 collo' }).click()
    await button(page, 'Guarda e paga').click()
    await button(page, /^Paga /).click()
    await tablet(page, 'Prodotti').getByRole('table').waitFor()
    await page.keyboard.press('Escape')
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
    assert.match(read[2], /· 1 collo$/)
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
    assert.deepEqual((await lines(card(page).locator('footer'))).slice(-2), ['Intanto arrivano 2 colli.', 'Salta a domani, 08:00'])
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
    assert.deepEqual((await lines(card(page))).slice(0, 4), ['Martedì 08:00', 'Arrivato', 'Penne · 1 collo', 'Farina · 1 collo'])
    const bar = page.locator('header').first()
    await bar.getByText('Martedì 08:00').waitFor()
    await bar.getByText('In pausa').waitFor()
    // nella campana restano solo i due che nel riepilogo non c'erano: il riso, che mancava già, e i colli di tutto il giorno, che sono di più
    await page.keyboard.press('Escape')
    await card(page).waitFor({ state: 'detached' })
    await bar.getByRole('button', { name: 'Avvisi: 2 da leggere' }).waitFor()
  }, REAL)
})

test('SC-136: se il giorno dopo è chiuso si salta a quello dopo ancora, e il pulsante dice quale; ciò che arriva intanto è nel riepilogo', async () => {
  await inShop(async (page) => {
    // un collo che arriva alle 13:00
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').getByRole('listitem').filter({ has: page.getByText('Spaghetti', { exact: true }) }).getByRole('button', { name: '+1 collo' }).click()
    await button(page, 'Guarda e paga').click()
    await button(page, /^Paga /).click()
    await tablet(page, 'Prodotti').getByRole('table').waitFor()
    await page.keyboard.press('Escape')
    await state(page, 'Chiuso').click()
    await day(page, 'Martedì').click()
    await button(page, 'Chiuso').last().click()
    await page.keyboard.press('Escape')
    await card(page).getByText('Intanto arrivano 3 colli.').waitFor()
    await button(page, 'Salta a mercoledì, 08:00').click()
    await says(page, 'Fino a mercoledì 08:00')
    await page.getByRole('region', { name: 'Mercoledì 08:00', exact: true }).waitFor({ timeout: 19_000 })
    const read = await lines(card(page))
    assert.deepEqual(read.slice(0, 5), ['Mercoledì 08:00', 'Arrivato', 'Penne · 1 collo', 'Farina · 1 collo', 'Spaghetti · 1 collo'])
    assert.ok(['Il conto di lunedì è pronto', 'Il conto di martedì è pronto'].every((line) => read.includes(line)), read.join(' | '))
  }, REAL)
})
