// «Nuova partita» trattata male: si entra e si esce di continuo, si preme due volte, la rete cade nel momento sbagliato, si incolla di tutto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { somebody } from '../../server/somebody'
import { withPage } from '../../setup/browser'
import { graphicsCards, startCounting, whatRuns } from '../what-runs'
import { button, inMenu, problem, processes, signUp } from './entry-page'
import { create, inShop, nameField, signShows, startOf, withNewGame } from './new-game-page'

/** Si va in «Nuova partita» e si torna subito al menu. */
async function inAndOut(page: Page): Promise<void> {
  await button(page, 'Nuova partita').click()
  await nameField(page).waitFor()
  await button(page, 'Menu').click()
  await inMenu(page).waitFor()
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

test('SC-22: chi esce da «Nuova partita» prima che arrivi il modello dell’ingresso non lascia occupata una scheda grafica', async () => {
  await withPage('/', async (page) => {
    await signUp(page, somebody())
    await startCounting(page)
    await inMenu(page).waitFor()
    await page.route('**/models/**', async (route) => { await new Promise((wake) => setTimeout(wake, 500)); await route.continue().catch(() => {}) })
    const { taken } = await graphicsCards(page)
    for (let times = 0; times < 3; times++) await inAndOut(page)
    await page.waitForTimeout(2_500)
    assert.deepEqual(await graphicsCards(page), { taken, held: 0, shown: 0 })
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
      assert.deepEqual({ canvases: await page.locator('canvas').count(), processes: await processes(page) }, { canvases: 1, processes: ['rules', 'saves'] }, how)
    })
  }
})

test('PA-19: un nome incollato perde l’a capo, i segni invisibili e gli spazi attorno, e il resto parte com’è', async () => {
  // ciò che si incolla da un documento: a capo in mezzo e in fondo, un segno che gira la scritta, uno spazio che non va a capo
  for (const [pasted, name] of [['Via\nRoma\n', 'Via Roma'], ['\u202eVia\u00a0Roma\u200b ', 'Via Roma'], ['  Caffe\u0300 dell’Orso\t', "Caffè dell'Orso"], ['W'.repeat(24), 'W'.repeat(24)]]) {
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
    // cade nel menu: né il programma del negozio 3D né i modelli sono ancora arrivati. Il sito invece risponde: senza, la partita non nasce
    const files = /\/(_next\/static|models)\//
    await page.route(files, (route) => route.abort('internetdisconnected'))
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await problem(page).getByText('Non riesco a scaricare i modelli.', { exact: true }).waitFor()
    await page.unroute(files)
    await button(page, 'Riprova').click()
    await inShop(page)
  }, /ERR_INTERNET_DISCONNECTED|ChunkLoadError|Failed to fetch/)
})

test('SC-25: il negozio non si mostra finché non sono arrivati anche i disegni delle confezioni: niente scatole bianche', async () => {
  await withNewGame(async (page) => {
    const late = Promise.withResolvers<void>(), loading = page.getByText('Scarico i modelli', { exact: true })
    await page.route('**/packs.json', async (route) => { await late.promise; await route.continue() })
    await nameField(page).fill('Via Roma')
    const drawings = page.waitForRequest('**/packs.json'), people = page.waitForResponse('**/people.glb')
    await create(page).click()
    await Promise.all([drawings, people])
    await page.waitForTimeout(1_500)
    assert.ok(await loading.isVisible(), 'il negozio si vede senza le stampe')
    late.resolve()
    await inShop(page)
  }, '/')
})

test('SC-25: se i modelli smettono di rispondere il caricamento non resta lì per sempre: dopo dieci secondi si può tornare al menu, o riprovare', async () => {
  await withNewGame(async (page) => {
    // la rete non cade: accetta la domanda e non risponde mai, come un Wi-Fi che si pianta
    await page.route('**/models/**', () => {})
    await nameField(page).fill('Via Roma')
    await page.clock.install()
    // il tempo si fa passare solo quando i modelli sono stati chiesti
    const asked = page.waitForRequest('**/people.glb')
    await create(page).click()
    await page.getByText('Scarico i modelli', { exact: true }).waitFor()
    await asked
    await page.clock.runFor(10_000)
    await button(page, 'Torna al menu').waitFor({ timeout: 2_000 })
    await page.unroute('**/models/**')
    await button(page, 'Riprova').click()
    await inShop(page)
  }, '/', /dalla rete non arriva più niente/)
})

test('SC-25: se il sito risponde ai modelli con un errore, il caricamento si ferma e propone «Riprova» come senza rete', async () => {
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
