// Dalle scelte al negozio aperto: il caricamento, e che cosa si può fare se si ferma. Dove c'entrano i modelli il negozio è quello 3D vero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { button, inMenu, problem, process, processes } from './entry-page'
import { create, inShop, nameField, signImage, startOf, withNewGame } from './new-game-page'

/**
 * A ogni fotogramma del caricamento: che cosa c'è scritto e quanto si legge, a che punto è la barra e quanto è lunga davvero, e se il negozio è
 * già aperto. È un testo per lo stesso motivo di `what-runs.ts`.
 */
const WATCH = `(() => {
  window.__loading = []
  const look = () => {
    // le parole stanno sopra la barra: nel negozio c'è anche la riga degli avvisi, che è uno \`status\` anche lei
    const bar = document.querySelector('[role=progressbar]'), words = bar && bar.previousElementSibling, whole = bar ? bar.getBoundingClientRect().width : 0
    // finito di svanire non è più largo niente
    if (whole > 0) window.__loading.push({
      at: performance.now(), words: words.textContent, seen: Number(getComputedStyle(words.parentElement).opacity),
      done: Number(bar.getAttribute('aria-valuenow')), wide: bar.firstElementChild.firstElementChild.getBoundingClientRect().width / whole,
      open: getComputedStyle(words).pointerEvents === 'none',
    })
    requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})()`
interface Frame { readonly at: number; readonly words: string; readonly seen: number; readonly done: number; readonly wide: number; readonly open: boolean }
declare const window: { readonly __loading: readonly Frame[] }
/** Ogni fotogramma con quello prima. */
const pairs = (frames: readonly Frame[]): (readonly [before: Frame, now: Frame])[] => frames.slice(1).map((now, i) => [frames[i], now])
/** La barra va solo avanti, mai più di quanto si è fatto. Passando da una frase all'altra ricomincia di colpo, senza accorciarsi sotto gli occhi. */
function goesForward(frames: readonly Frame[]): void {
  for (const [before, now] of pairs(frames)) {
    if (now.words === before.words) assert.ok(now.done >= before.done && now.wide >= before.wide, 'la barra torna indietro')
    assert.ok(now.wide <= now.done / 1_000 + 0.01, 'la barra è più avanti di quanto si è fatto')
  }
}

async function start(page: Page): Promise<void> {
  await nameField(page).fill('Via Roma')
  await create(page).click()
}
/** Della partita non è rimasto acceso niente: né una tela né il processo delle regole. I salvataggi restano, finché si è dentro. */
async function nothingLeft(page: Page): Promise<void> {
  await inMenu(page).waitFor()
  assert.deepEqual({ canvases: await page.locator('canvas').count(), processes: await processes(page) }, { canvases: 0, processes: ['saves'] })
}

test('PA-18, SC-25: con «Crea partita» si leggono «Scarico i modelli» e «Preparo il negozio», con una barra, e poi si vede il negozio 3D', async () => {
  await withNewGame(async (page) => {
    // qui l'insegna è quella vera
    await signImage(page).and(page.locator('[src]')).waitFor()
    assert.equal(await signImage(page).evaluate((image) => (image as HTMLImageElement).naturalWidth), 1536)
    await page.evaluate(WATCH)
    // una rete lenta: i modelli arrivano uno alla volta
    const network = await page.context().newCDPSession(page)
    await network.send('Network.enable')
    await network.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 250_000, uploadThroughput: 250_000 })
    await start(page)
    await inShop(page)
    for (const text of ['Chiuso', 'In pausa', '1.500,00 €']) await page.getByText(text, { exact: true }).waitFor()

    const frames = await page.evaluate(() => window.__loading), [first] = frames
    assert.deepEqual([...new Set(frames.map(({ words }) => words))], ['Scarico i modelli', 'Preparo il negozio'])
    const download = frames.filter(({ words }) => words === 'Scarico i modelli')
    assert.ok(new Set(download.map(({ done }) => done)).size >= 4, 'la barra non segue i modelli che arrivano')
    goesForward(frames)
    assert.ok(Math.max(...download.map(({ wide }) => wide)) > 0.5, 'la barra non si allunga')
    // le parole compaiono solo se c'è da aspettare
    const seen = frames.find(({ seen }) => seen > 0.02)
    assert.equal(seen?.words, 'Scarico i modelli')
    assert.ok(seen.at - first.at > 280, `si leggono già dopo ${Math.round(seen.at - first.at)} ms`)

    // aperto il negozio, del caricamento non resta niente sopra
    await page.getByRole('progressbar', { includeHidden: true }).waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => document.elementFromPoint(640, 360)?.tagName), 'CANVAS')
  }, '/')
})

test('SC-25: prima «Scarico i modelli» e poi «Preparo il negozio», e ogni volta la barra ricomincia da capo', async () => {
  await withNewGame(async (page) => {
    await page.evaluate(WATCH)
    await start(page)
    await inShop(page)
    const frames = (await page.evaluate(() => window.__loading)).filter(({ open }) => !open)
    goesForward(frames)
    for (const text of ['Scarico i modelli', 'Preparo il negozio']) {
      const these = frames.filter(({ words }) => words === text)
      assert.ok(these.some(({ seen }) => seen === 1), `«${text}» non si legge`)
      assert.ok(Math.min(...these.map(({ wide }) => wide)) < 0.05 && Math.max(...these.map(({ wide }) => wide)) > 0.95, `con «${text}» la barra non va da un capo all'altro`)
    }
  }, '/dev/entry?slow')
})

test('SC-25: se non c’è niente da aspettare le parole non passano di corsa: aperto il negozio non ne compaiono più', async () => {
  await withNewGame(async (page) => {
    // qui le parole aspettano un secondo, e il caricamento ci mette tre secondi ad andarsene: così il negozio si apre prima di loro anche se il computer è carico
    await page.addStyleTag({ content: 'div:has(> [role=progressbar]) { transition-delay: 1s !important } .fixed:has([role=progressbar]) { transition-duration: 3s !important }' })
    await page.evaluate(WATCH)
    await start(page)
    await inShop(page)
    await page.waitForTimeout(1_500)
    const frames = await page.evaluate(() => window.__loading)
    assert.ok(frames.some(({ open }) => open), 'il caricamento non si è visto andare via')
    // se si è aperto mentre stavano già comparendo, nel primo fotogramma possono essere cresciute ancora
    for (const [before, now] of pairs(frames)) if (now.open && (before.open || before.seen === 0)) assert.ok(now.seen <= before.seen, 'le parole compaiono mentre il caricamento se ne va')
  })
})

test('PA-18: due partite con le stesse scelte non sono la stessa: seme e codice nascono ogni volta', async () => {
  await withNewGame(async (page) => {
    const games: Awaited<ReturnType<typeof startOf>>[] = []
    for (let time = 1; time <= 2; time++) {
      await start(page)
      await inShop(page)
      games.push(await startOf(page))
      await page.reload()
      await button(page, 'Nuova partita').click()
      await button(page, 'Sostituiscila').click()
    }
    const [{ seed, game, ...choices }, other] = games
    assert.ok(seed !== other.seed && game !== other.game)
    assert.deepEqual({ ...choices, seed: other.seed, game: other.game }, other)
  })
})

test('se l’accesso finisce mentre si gioca il negozio resta aperto', async () => {
  await withNewGame(async (page) => {
    await start(page)
    await inShop(page)
    const other = await page.context().newPage()
    await other.goto('/dev/entry')
    await inMenu(other).click()
    await button(other, 'Accedi').waitFor()
    await other.close()
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.waitForTimeout(400)
    assert.ok(await page.getByText('Lunedì 07:00', { exact: true }).isVisible())
  }, '/dev/entry', /401/)
})

test('SC-25: se i modelli non arrivano lo dice, con «Riprova» e «Torna al menu»; tornata la rete «Riprova» apre il negozio', async () => {
  await withNewGame(async (page) => {
    const words = 'Non riesco a scaricare i modelli.'
    await page.route('**/models/**', (route) => route.abort())
    await start(page)
    await problem(page).getByText(words, { exact: true }).waitFor()
    assert.equal(await page.getByRole('progressbar').count(), 0)
    // non è cambiato niente: si ferma di nuovo, e lo ridice
    await button(page, 'Riprova').click()
    await page.getByRole('progressbar').waitFor()
    await problem(page).getByText(words, { exact: true }).waitFor()

    await button(page, 'Torna al menu').click()
    await nothingLeft(page)
    await button(page, 'Nuova partita').click()
    await start(page)
    await problem(page).getByText(words, { exact: true }).waitFor()
    await page.unroute('**/models/**')
    await button(page, 'Riprova').click()
    await inShop(page)
    assert.equal(await problem(page).count(), 0)
  }, '/', /ERR_FAILED|Failed to fetch/)
})

test('SC-25: se il negozio non si prepara lo dice, con gli stessi due pulsanti', async () => {
  await withNewGame(async (page) => {
    await page.evaluate(() => { WebGL2RenderingContext.prototype.linkProgram = () => { throw new Error('rotto apposta dalla prova') } })
    await start(page)
    await problem(page).getByText('Non riesco a preparare il negozio.', { exact: true }).waitFor()
    await button(page, 'Riprova').waitFor()
    await button(page, 'Torna al menu').click()
    await nothingLeft(page)
  }, '/', /rotto apposta dalla prova/)
})

test('se il negozio si ferma mentre si gioca lo dice, e si può ricominciare o tornare al menu', async () => {
  await withNewGame(async (page) => {
    const breakRules = async () => {
      await (await process(page, 'rules')).evaluate(() => { setTimeout(() => { throw new Error('rotto apposta dalla prova') }) })
      await page.getByRole('alertdialog', { name: 'Il negozio si è fermato.' }).waitFor()
    }
    await start(page)
    await inShop(page)
    await breakRules()
    await button(page, 'Riprova').click()
    await page.getByRole('alertdialog').waitFor({ state: 'detached' })
    await inShop(page)
    await breakRules()
    await button(page, 'Torna al menu').click()
    await nothingLeft(page)
  }, '/dev/entry', /rotto apposta dalla prova/)
})
