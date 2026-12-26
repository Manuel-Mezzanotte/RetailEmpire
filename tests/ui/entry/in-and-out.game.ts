// «Nuova partita» trattata male: si entra e si esce di continuo, si preme due volte, la rete cade nel momento sbagliato, si incolla di tutto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { graphicsCards, startCounting, whatRuns } from '../what-runs'
import { button, inMenu, problem, signUp } from './entry-page'
import { create, inShop, nameField, signImage, signShows, startOf, withNewGame } from './new-game-page'

/** Si va in «Nuova partita» e si torna subito al menu. */
async function inAndOut(page: Page, look: () => Promise<unknown> = () => Promise.resolve()): Promise<void> {
  await button(page, 'Nuova partita').click()
  await nameField(page).waitFor()
  await look()
  await button(page, 'Menu').click()
  await inMenu(page).waitFor()
}
/** Aspetta che si veda l'insegna vera, disegnata dal negozio 3D. */
async function signSeen(page: Page): Promise<void> {
  while (!await signImage(page).evaluate((image) => (image as HTMLImageElement).naturalWidth)) await page.waitForTimeout(20)
}

test('SC-22: venti volte avanti e indietro fra il menu e «Nuova partita» non lasciano acceso niente, e poi si gioca', async () => {
  await withNewGame(async (page) => {
    await button(page, 'Menu').click()
    // da qui si conta: ricaricando si resta dentro
    await startCounting(page)
    await inMenu(page).waitFor()
    await inAndOut(page)
    const before = await whatRuns(page)
    for (let times = 0; times < 20; times++) await inAndOut(page)
    assert.deepEqual(await whatRuns(page), before)
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await signShows(page, 'Via Roma')
    await create(page).click()
    await inShop(page)
  })
})

const NOT_BACK = 'prova-giro-1-a, 3: lo studio non la restituisce'
/** Entrati, e nel menu, con il conto delle schede grafiche dentro la pagina. */
async function countingCards(run: (page: Page) => Promise<void>): Promise<void> {
  await withPage('/', async (page) => {
    await signUp(page, somebody())
    await startCounting(page)
    await inMenu(page).waitFor()
    await run(page)
  })
}

test('SC-22: uscendo da «Nuova partita» la scheda grafica torna subito libera, come quando si chiude il negozio', { todo: NOT_BACK }, async () => {
  await countingCards(async (page) => {
    await inAndOut(page, () => signSeen(page))
    assert.equal((await graphicsCards(page)).held, 0)
  })
})

test('SC-22: chi esce da «Nuova partita» prima che arrivi il modello dell’ingresso non ne lascia una accesa', { todo: `${NOT_BACK}, e la prende dopo che si è usciti` }, async () => {
  await countingCards(async (page) => {
    await page.route('**/models/**', async (route) => { await new Promise((wake) => setTimeout(wake, 500)); await route.continue().catch(() => {}) })
    const { taken } = await graphicsCards(page)
    for (let times = 0; times < 3; times++) await inAndOut(page)
    await page.waitForTimeout(2_500)
    assert.deepEqual(await graphicsCards(page), { taken, held: 0 })
  })
})

test('PA-18: comunque si prema due volte in fretta, parte una partita sola', async () => {
  const ways: Readonly<Record<string, (page: Page) => Promise<unknown>>> = {
    'un doppio clic': (page) => create(page).dblclick(),
    'tre clic nello stesso istante': (page) => create(page).evaluate((node) => { for (let times = 0; times < 3; times++) (node as HTMLElement).click() }),
    'Invio tenuto premuto': async (page) => {
      await nameField(page).focus()
      for (let times = 0; times < 12; times++) await page.keyboard.down('Enter')
      await page.keyboard.up('Enter')
    },
  }
  for (const [how, press] of Object.entries(ways)) {
    await withNewGame(async (page) => {
      await nameField(page).fill('Via Roma')
      await press(page)
      await inShop(page).catch((cause: unknown) => { throw new Error(how, { cause }) })
      assert.equal((await startOf(page)).shop, 'Via Roma', how)
      assert.deepEqual({ canvases: await page.locator('canvas').count(), workers: page.workers().length }, { canvases: 1, workers: 1 }, how)
    })
  }
})

test('salvataggi, 4: ogni partita nuova ha un codice e un seme suoi, anche con le stesse scelte e nella stessa pagina', async () => {
  // con lo stesso codice il sito prenderebbe una partita nuova per una copia di quella di prima, e il conto delle copie non tornerebbe più
  const started: { readonly game: string; readonly seed: number }[] = []
  await withNewGame(async (page) => {
    for (let times = 0; times < 3; times++) {
      await nameField(page).fill('Via Roma')
      await create(page).click()
      await inShop(page)
      started.push(await startOf(page))
      await page.reload()
      await button(page, 'Nuova partita').click()
      await nameField(page).waitFor()
    }
  })
  assert.deepEqual([new Set(started.map(({ game }) => game)).size, new Set(started.map(({ seed }) => seed)).size], [3, 3])
})

test('PA-19: un nome incollato perde l’a capo, i segni invisibili e gli spazi attorno, e il resto parte com’è', async () => {
  // ciò che si incolla da un documento: a capo in mezzo e in fondo, un segno che gira la scritta, uno spazio che non va a capo
  for (const [pasted, name] of [['Via\nRoma\n', 'Via Roma'], ['\u202eVia\u00a0Roma\u200b ', 'Via Roma'], ['  Caffe\u0300 dell’Orso\t', "Caffè dell'Orso"], ['W'.repeat(20), 'W'.repeat(20)]]) {
    await withNewGame(async (page) => {
      await page.keyboard.insertText(pasted)
      await signShows(page, name)
      await create(page).click()
      await inShop(page)
      assert.equal((await startOf(page)).shop, name)
    })
  }
})

test('SC-25: ricaricando la pagina a metà del caricamento si ritrova il menu, e si può ricominciare', async () => {
  await withNewGame(async (page) => {
    await page.route('**/models/**', async (route) => { await new Promise((wake) => setTimeout(wake, 400)); await route.continue().catch(() => {}) })
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await page.getByText('Scarico i modelli', { exact: true }).waitFor()
    await page.reload()
    await inMenu(page).waitFor()
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Milano')
    await create(page).click()
    await inShop(page)
    assert.equal((await startOf(page)).shop, 'Via Milano')
  }, '/')
})

test('SC-25: se il negozio 3D non si è scaricato per colpa della rete, tornata la rete «Riprova» lo scarica', async () => {
  await withPage('/', async (page) => {
    await signUp(page, somebody())
    // cade nel menu: né il programma del negozio 3D né i modelli sono ancora arrivati
    await page.context().setOffline(true)
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await problem(page).getByText('Non riesco a scaricare i modelli.', { exact: true }).waitFor()
    await page.context().setOffline(false)
    await button(page, 'Riprova').click()
    await inShop(page)
  }, /ERR_INTERNET_DISCONNECTED|ChunkLoadError|Failed to fetch/)
})

test('SC-25: se i modelli smettono di rispondere il caricamento non resta lì per sempre: dopo un minuto si può riprovare o tornare al menu',
  { todo: 'prova-giro-1-a, 2: resta «Scarico i modelli», senza pulsanti' }, async () => {
    await withNewGame(async (page) => {
      // la rete non cade: accetta la domanda e non risponde mai, come un Wi-Fi che si pianta
      await page.route('**/models/**', () => {})
      await nameField(page).fill('Via Roma')
      await page.clock.install()
      await create(page).click()
      await page.getByText('Scarico i modelli', { exact: true }).waitFor()
      for (let seconds = 0; seconds < 60; seconds += 5) await page.clock.runFor(5_000)
      for (const name of ['Riprova', 'Torna al menu']) await button(page, name).waitFor({ timeout: 2_000 })
    }, '/')
  })

test('SC-25: se il sito risponde ai modelli con un errore, il caricamento si ferma e propone «Riprova» come senza rete',
  { todo: 'prova-giro-1-a, 1: si apre lo stesso, con i pezzi di riserva e senza il proprietario, fino a quando non si ricarica' }, async () => {
    await withNewGame(async (page) => {
      // è ciò che risponde Cloudflare mentre il mini PC si riavvia
      await page.route('**/models/**', (route) => route.fulfill({ status: 502, body: 'Bad gateway' }))
      await nameField(page).fill('Via Roma')
      await create(page).click()
      await problem(page).getByText('Non riesco a scaricare i modelli.', { exact: true }).waitFor({ timeout: 10_000 })
      await page.unroute('**/models/**')
      await button(page, 'Riprova').click()
      await inShop(page)
    }, '/', /502/)
  })
