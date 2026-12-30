// «Carica partita», dal menu (SC-24): che cosa si legge su ogni slot, che cosa si chiede prima di aprirne uno, e che cosa si vede quando non si apre.
// Nel browser, con il processo dei salvataggi vero e il sito vero. Frasi e numeri sono riscritti qui a mano dai capitoli 1 e 8.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Page } from 'playwright-core'
import { FORMAT } from '@/rules'
import { button, inMenu } from '../entry/entry-page'
import { imagesKept, inShop, withNewGame } from '../entry/new-game-page'
import { answers, backToMenu, createGame, fileIn, load, nextSave, question, read, realDate, saveElsewhere, slot, slotsOf } from './saves-page'

const NO_ANSWER = 'Non riesco a collegarmi. Riprova tra poco.', NOT_KEPT = 'Non riesco a conservare la partita. Riprova tra poco.'
const GONE = 'Questa copia non c’è più.', CONVERT = 'La versione nuova non apre questa partita. È al sicuro: riprova più avanti.'
const NEWER = 'Questa partita è stata salvata con una versione più nuova. Ricarica la pagina.'
/** Le copie di PA-97: quella del giorno 34, e quella del giorno 12. */
const SATURDAY = { now: 48_420_000, balance: 3_012_000 }, FRIDAY = { now: 16_290_000, balance: 3_620_000 }

/** Dal menu a «Carica partita». */
async function openSlots(page: Page): Promise<void> {
  await button(page, 'Carica partita').click()
  await page.getByRole('heading', { name: 'Carica partita', exact: true }).waitFor()
}

test('PA-16, SC-24, PA-87, PA-92: dal menu si vedono i tre slot, anche quelli vuoti, con l’immagine e le voci di ogni copia', async () => {
  await withNewGame(async (page) => {
    // senza partite non c'è niente da caricare
    await button(page, 'Menu').click()
    await inMenu(page).waitFor()
    assert.equal(await button(page, 'Carica partita').count(), 0)
    await button(page, 'Nuova partita').click()

    await createGame(page, 'Via Roma')
    await backToMenu(page)
    await openSlots(page)
    assert.deepEqual([await read(page, 2), await read(page, 3)], [['Vuoto'], ['Vuoto']])
    assert.equal(await page.getByRole('button', { name: 'Carica', exact: true }).count(), 1)
    // l'immagine è quella salvata con la partita, e uscendo non resta in memoria
    const [first] = await slotsOf(page), image = slot(page, 1).locator('img')
    await image.waitFor()
    assert.ok(await image.evaluate((node) => (node as HTMLImageElement).decode().then(() => (node as HTMLImageElement).naturalWidth > 0)))
    assert.deepEqual([first?.picture, await imagesKept(page)], [true, 1])
    assert.deepEqual(await read(page, 1), ['Slot 1', 'Via Roma', 'Giorno 1, lunedì 07:00', '1.500 €', 'Salvato', realDate(first?.savedAt), 'Carica'])
    await page.keyboard.press('Escape')
    await inMenu(page).waitFor()
    // nel menu c'è quella di «Continua»: si guarda da una pagina che non ne ha
    await button(page, 'Impostazioni').click()
    await page.getByRole('heading', { name: 'Impostazioni', exact: true }).waitFor()
    for (let tries = 0; tries < 50 && await imagesKept(page); tries++) await page.waitForTimeout(40)
    assert.equal(await imagesKept(page), 0)

    // una copia fatta a mano porta il suo nome, o il suo momento; lo slot 1 sempre quello del negozio
    await saveElsewhere(page, 2, { ...FRIDAY, name: 'Prima del nuovo piano' })
    await saveElsewhere(page, 3, { shop: 'Via Milano', now: 39_960_000, balance: -1_250_050 })
    await saveElsewhere(page, 1, { ...SATURDAY, name: 'Un nome che non si legge' })
    await backToMenu(page)
    await openSlots(page)
    const [one, two, three] = (await slotsOf(page)).map((copy) => realDate(copy?.savedAt))
    assert.deepEqual(await read(page, 1), ['Slot 1', 'Via Roma', 'Giorno 34, sabato 15:00', '30.120 €', 'Salvato', one, 'Carica'])
    assert.deepEqual(await read(page, 2), ['Slot 2', 'Prima del nuovo piano', 'Via Roma', 'Giorno 12, venerdì 07:30', '36.200 €', 'Salvato', two, 'Carica'])
    assert.deepEqual(await read(page, 3), ['Slot 3', 'Giorno 28, 18:00', 'Via Milano', 'Giorno 28, domenica 18:00', '−12.500,50 €', 'Salvato', three, 'Carica'])
    await button(page, 'Menu').click()
    await inMenu(page).waitFor()
  })
})

test('PA-87, SC-21: chi lascia il menu nell’istante in cui compare la foto di «Continua» non trova un errore', async () => {
  // gli errori della pagina li conta `withNewGame`
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    for (let time = 0; time < 5; time++) {
      await backToMenu(page)
      await page.evaluate(() => new Promise<void>((done) => {
        const watcher = new MutationObserver(leave)
        function leave(): void {
          if (!document.querySelector('nav img[src^="blob:"]')) return
          watcher.disconnect()
          for (const one of document.querySelectorAll('button')) if (one.innerText.trim() === 'Impostazioni') one.click()
          done()
        }
        watcher.observe(document, { childList: true, subtree: true, attributes: true })
        leave()
      }))
      await page.getByRole('heading', { name: 'Impostazioni', exact: true }).waitFor()
    }
  })
})

test('SC-152, PA-97, PA-109: caricando lo slot 2 il suo riquadro diventa la domanda; quella che si perde si può conservare nello slot 3, e si legge quale si perde lì', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const kept = await saveElsewhere(page, 2, { ...FRIDAY, name: 'Prima del nuovo piano' })
    await saveElsewhere(page, 3, { shop: 'Via Milano', now: 39_960_000, balance: 1_250_050, name: 'Da provare' })
    await saveElsewhere(page, 1, SATURDAY)
    await backToMenu(page)
    await openSlots(page)
    await load(page, 2).click()
    const asks = slot(page, 2).getByRole('group', { name: 'Torni al giorno 12, venerdì 07:30.', exact: true })
    await asks.getByText('Si perde Via Roma, giorno 34, sabato 15:00, 30.120 €.', { exact: true }).waitFor()
    assert.deepEqual(await answers(asks), [
      'Torna al giorno 12, 07:30',
      'Conservala nello slot 3\nSi perde “Da provare”, Via Milano, giorno 28, domenica 18:00, 12.500,50 €.',
      'Annulla',
    ])
    // la domanda ha preso il posto di quello slot, e gli altri restano com'erano
    assert.deepEqual([await load(page, 1).count(), await load(page, 2).count(), await load(page, 3).count()], [1, 0, 1])
    // Esc chiude una cosa alla volta (SC-165): prima la domanda, poi la pagina
    await page.keyboard.press('Escape')
    await load(page, 2).waitFor()
    assert.equal(await question(page, 'Torni al giorno 12, venerdì 07:30.').count(), 0)

    await load(page, 2).click()
    const saved = nextSave(page)
    await button(page, /^Conservala nello slot 3/).click()
    await inShop(page)
    await page.getByText('In pausa', { exact: true }).waitFor()
    await saved
    // PA-96: si gioca nello slot 1, e la copia dello slot 2 resta com'è
    const [first, second, third] = await slotsOf(page)
    assert.deepEqual([second?.save, second?.name, third?.summary.shop, third?.summary.balance], [kept, 'Prima del nuovo piano', 'Via Roma', 3_012_000])
    assert.ok(first && first.save !== kept)
  })
})

test('SC-152, PA-97: quando non si perde niente si carica e basta: lo slot 1 dal menu, e la copia che viene da quella dello slot 1', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma')
    await saveElsewhere(page, 2, { ...FRIDAY, base: save })
    await backToMenu(page)
    await openSlots(page)
    await load(page, 1).click()
    await inShop(page)
    await backToMenu(page)
    await openSlots(page)
    await load(page, 2).click()
    await inShop(page)
  })
})

test('PA-119, SC-191: al posto di «Carica» si legge perché una copia non si apre, e gli altri slot funzionano', async () => {
  const file = (text: string) => new Uint8Array(gzipSync(text))
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const [{ save } = { save: '' }] = (await slotsOf(page)).filter((copy) => copy !== null)
    // la prima è rovinata, e se ne accorge chi salva; la seconda è di una versione che non c'è ancora, e se ne accorgono le regole
    const broken = await saveElsewhere(page, 2, { file: file('rotta'), base: save })
    const newer = await saveElsewhere(page, 3, { file: file(JSON.stringify({ format: 99, build: 'domani', game: crypto.randomUUID(), state: {}, page: null })), base: save })
    await backToMenu(page)
    await openSlots(page)
    for (const [number, why] of [[2, CONVERT], [3, NEWER]] as const) {
      await load(page, number).click()
      // si torna qui anche quando il caricamento era già cominciato
      await slot(page, number).getByText(why, { exact: true }).waitFor()
      assert.equal(await load(page, number).count(), 0)
    }
    assert.deepEqual((await slotsOf(page)).slice(1).map((copy) => copy?.save), [broken, newer])
    await load(page, 1).click()
    await inShop(page)
  }, '/dev/entry', /salvataggi|SyntaxError|JSON/)
})

test('PA-119, PA-97: una partita di una versione che non si sa convertire non si apre nemmeno dopo aver risposto, e quella dello slot 1 resta dov’è', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma'), written = JSON.parse(gunzipSync(await fileIn(page, 1)).toString()) as { readonly format: number }
    assert.equal(written.format, FORMAT)
    const old = await saveElsewhere(page, 2, { ...FRIDAY, format: 0, file: new Uint8Array(gzipSync(JSON.stringify({ ...written, format: 0 }))) })
    const broken = await saveElsewhere(page, 3, { ...FRIDAY, file: new Uint8Array(gzipSync('rotta')) })
    await backToMenu(page)
    await openSlots(page)
    for (const number of [2, 3] as const) {
      await load(page, number).click()
      await button(page, 'Torna al giorno 12, 07:30').click()
      await slot(page, number).getByText(CONVERT, { exact: true }).waitFor()
      assert.deepEqual([await load(page, number).count(), await page.getByRole('group').count()], [0, 0])
    }
    assert.deepEqual((await slotsOf(page)).map((copy) => copy?.save), [save, old, broken])
    await load(page, 1).click()
    await inShop(page)
  }, '/dev/entry', /salvataggi|SyntaxError|JSON/)
})

test('se intanto un altro computer ha salvato, lo slot dice che quella copia non c’è più, e mostra quella nuova', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma')
    await saveElsewhere(page, 2, { ...FRIDAY, base: save, name: 'La prima' })
    await backToMenu(page)
    await openSlots(page)
    await saveElsewhere(page, 2, { ...FRIDAY, base: save, name: 'La seconda' })
    await load(page, 2).click()
    await slot(page, 2).getByRole('alert').getByText(GONE, { exact: true }).waitFor()
    assert.equal(await page.getByRole('alert').filter({ hasText: GONE }).count(), 1)
    await slot(page, 2).getByRole('heading', { name: 'La seconda', exact: true }).waitFor()
    await load(page, 2).click()
    await inShop(page)
  }, '/dev/entry', /404/)
})

test('SC-12, PA-118: se il sito non risponde, o non può conservare la partita, lo si legge nello slot e non cambia niente', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const kept = await saveElsewhere(page, 2, FRIDAY), first = await saveElsewhere(page, 1, SATURDAY)
    await backToMenu(page)
    await openSlots(page)
    await load(page, 2).click()
    const asks = question(page, 'Torni al giorno 12, venerdì 07:30.')

    // mentre si aspetta il pulsante premuto dice che cosa succede, gli altri sono spenti, e Invio non cambia la risposta
    let refuse: () => void = () => {}
    await page.route('**/api/saves/copy', async (route) => {
      await new Promise<void>((done) => { refuse = done })
      await route.fulfill({ status: 503, json: { error: { code: 'DISK_FULL' } } })
    })
    const asked = page.waitForRequest('**/api/saves/copy')
    await button(page, 'Conservala nello slot 3').click()
    await asked
    await page.keyboard.press('Enter')
    assert.deepEqual(await answers(asks), ['Torna al giorno 12, 07:30', 'Conservo la partita…', 'Annulla'])
    for (const answer of await page.getByRole('button', { name: /^(Torna|Conservo|Annulla|Carica)/ }).all()) assert.equal(await answer.getAttribute('aria-disabled'), 'true')
    refuse()
    await asks.getByRole('alert').getByText(NOT_KEPT, { exact: true }).waitFor()
    await page.unroute('**/api/saves/copy')

    await page.context().setOffline(true)
    await button(page, 'Torna al giorno 12, 07:30').click()
    await asks.getByRole('alert').getByText(NO_ANSWER, { exact: true }).waitFor()
    await page.context().setOffline(false)
    assert.deepEqual((await slotsOf(page)).map((copy) => copy?.save ?? null), [first, kept, null])
    await button(page, 'Torna al giorno 12, 07:30').click()
    await inShop(page)
  }, '/dev/entry', /ERR_INTERNET_DISCONNECTED|Failed to fetch|il sito non|503/)
})

test('SC-24, PA-103: una copia che il sito non ha ancora porta scritto «Da sincronizzare», e appena arriva «Salvato»', async () => {
  await withNewGame(async (page) => {
    await page.route('**/api/saves/1', (route) => (route.request().method() === 'PUT' ? route.abort() : route.continue()))
    const failed = page.waitForEvent('requestfailed')
    await page.getByLabel('Nome del negozio', { exact: true }).fill('Via Roma')
    await button(page, 'Crea partita').click()
    await inShop(page)
    await failed
    // prima del menu il gioco riprova a mandarla (SC-19): non riesce, e si va avanti lo stesso
    await page.reload()
    await button(page, 'Vai al menu').click()
    await openSlots(page)
    // la data è quella in cui è nata qui: il sito non gliene ha ancora data una
    assert.deepEqual((await read(page, 1)).toSpliced(5, 1), ['Slot 1', 'Via Roma', 'Giorno 1, lunedì 07:00', '1.500 €', 'Da sincronizzare', 'Carica'])
    await page.unroute('**/api/saves/1')
    const saved = nextSave(page)
    await backToMenu(page)
    await openSlots(page)
    await saved
    await slot(page, 1).getByText('Salvato', { exact: true }).waitFor()
    assert.equal((await read(page, 1))[5], realDate((await slotsOf(page))[0]?.savedAt))
  }, '/dev/entry', /ERR_FAILED|Failed to fetch|il sito non/)
})

test('PA-98, SC-215: «Elimina» mostra che cosa si perde e chiede; se intanto un altro computer ha salvato non elimina niente e la domanda mostra la copia nuova', async () => {
  await withNewGame(async (page) => {
    const { save } = await createGame(page, 'Via Roma')
    await saveElsewhere(page, 2, { ...FRIDAY, name: 'Prima del nuovo piano' })
    await backToMenu(page)
    await openSlots(page)
    const asks = question(page, 'Eliminare questa partita?'), bin = button(page, 'Elimina lo slot 2')
    await bin.click()
    assert.deepEqual(await answers(asks), ['Elimina', 'Annulla'])
    for (const text of ['Prima del nuovo piano', 'Via Roma', 'Giorno 12, venerdì 07:30', '36.200 €']) await asks.getByText(text, { exact: true }).waitFor()
    await page.keyboard.press('Escape')
    await asks.waitFor({ state: 'detached' })

    await bin.click()
    const newer = await saveElsewhere(page, 2, { ...SATURDAY, name: 'Dopo il nuovo piano' })
    await button(page, 'Elimina').click()
    await asks.getByText('Dopo il nuovo piano', { exact: true }).waitFor()
    assert.equal((await slotsOf(page))[1]?.save, newer)
    await button(page, 'Elimina').click()
    await asks.waitFor({ state: 'detached' })
    assert.deepEqual([await read(page, 2), (await slotsOf(page)).map((copy) => copy?.save ?? null)], [['Vuoto'], [save, null, null]])
  })
})
