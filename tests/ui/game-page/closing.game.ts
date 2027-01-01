// Chiudere la pagina mentre si gioca (SC-153, PA-101): il browser chiede, e intanto la partita è già al sicuro. La domanda la scrive il browser:
// qui si guarda che la faccia, e che cosa si ritrova dopo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import type { Page } from 'playwright-core'
import { button, problem } from '../entry/entry-page'
import { create, inShop, nameField, withNewGame } from '../entry/new-game-page'
import { createGame, nextSave, shopsOf, slotsOf, underContinue } from './saves-page'

/** Chi gioca legge la domanda del browser, ci pensa un attimo e risponde. Restituisce le domande arrivate. */
function answering(page: Page, leaves = true, thinks = 700): string[] {
  const asked: string[] = []
  page.on('dialog', (dialog) => {
    asked.push(dialog.type())
    wait(thinks).then(() => (leaves ? dialog.accept() : dialog.dismiss())).catch((error: unknown) => { asked.push(String(error)) })
  })
  return asked
}
const hour = (page: Page): Promise<string> => page.getByText(/^Lunedì \d\d:\d\d$/).innerText().then((text) => text.slice(-5))
const minuteOf = (text: string): number => Number(text.slice(0, 2)) * 60 + Number(text.slice(3))
/** Fa correre la partita per due o tre minuti dei suoi, e la lascia in pausa. Restituisce l'ora a cui è arrivata. */
async function play(page: Page): Promise<string> {
  const from = minuteOf(await hour(page))
  await page.keyboard.press('Space')
  while (minuteOf(await hour(page)) < from + 2) await wait(50)
  await page.keyboard.press('Space')
  await page.getByText('In pausa', { exact: true }).waitFor()
  return hour(page)
}
/** Rende grande la partita: nella copia che si fa chiudendo ci sono due milioni di caratteri in più, dove riaprendo si possono buttare. */
const HEAVY = `(() => {
  const post = Worker.prototype.postMessage, weight = Array.from({ length: 100_000 }, () => Math.random())
  Worker.prototype.postMessage = function (said, ...rest) { return post.call(this, said?.kind === 'saveTo' ? { ...said, page: { ...said.page, weight } } : said, ...rest) }
})()`
/** Il menu in una scheda nuova dello stesso browser. La scheda di prima, se c'è ancora, si chiude. */
async function openAgain(page: Page, before = page): Promise<Page> {
  const next = await page.context().newPage()
  if (!before.isClosed()) await before.close()
  await next.goto('/dev/entry')
  await button(next, 'Nuova partita').waitFor()
  return next
}

test('SC-153, PA-101: ricaricando mentre si gioca il browser chiede, e chi conferma non perde niente', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const left = await play(page), asked = answering(page)
    await page.reload()
    assert.deepEqual(asked, ['beforeunload'])
    await button(page, 'Continua').waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${left}`)
  })
})

test('SC-153, PA-101: andando a un altro indirizzo mentre si gioca il browser chiede, e tornando indietro c’è tutto', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const left = await play(page), asked = answering(page)
    await page.goto('/api/health')
    assert.deepEqual(asked, ['beforeunload'])
    await page.goBack()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${left}`)
  })
})

test('SC-153, PA-101: chi conferma in un attimo non perde niente lo stesso, nemmeno con una partita grande, ricaricando, andando altrove e chiudendo la scheda', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    let now = page
    for (const leave of [
      () => now.reload(),
      () => now.goto('/api/health'),
      async () => {
        const closed = now.waitForEvent('close')
        await now.close({ runBeforeUnload: true })
        await closed
      },
    ]) {
      const left = await play(now), asked = answering(now, true, 0)
      await now.evaluate(HEAVY)
      await leave()
      assert.deepEqual(asked, ['beforeunload'])
      now = await openAgain(page, now)
      assert.equal(await underContinue(now), `Via Roma, giorno 1, lunedì ${left}`)
      await button(now, 'Continua').click()
      await now.getByText('In pausa', { exact: true }).waitFor()
    }
  })
})

test('SC-153, PA-101: chiudendo la scheda mentre si gioca, dopo la domanda la partita è tutta lì, anche se il sito non rispondeva', async () => {
  for (const silent of [false, true]) {
    await withNewGame(async (page) => {
      await createGame(page, 'Via Roma')
      const left = await play(page), asked = answering(page), closed = page.waitForEvent('close')
      if (silent) await page.route('**/api/saves/1', (route) => route.abort())
      await page.close({ runBeforeUnload: true })
      await closed
      assert.deepEqual(asked, ['beforeunload'])
      const next = await openAgain(page)
      assert.equal(await underContinue(next), `Via Roma, giorno 1, lunedì ${left}`)
      await button(next, 'Continua').click()
      await next.getByText(`Lunedì ${left}`, { exact: true }).waitFor()
    }, '/dev/entry', /ERR_FAILED|Failed to fetch|il sito non risponde/)
  }
})

test('SC-153: se è già tutto salvato il browser non chiede niente', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const asked = answering(page)
    // la pagina sa che il sito ha confermato un attimo dopo la sua risposta
    await wait(300)
    await page.reload()
    await button(page, 'Continua').waitFor()
    assert.deepEqual(asked, [])
  })
})

test('SC-153: se il sito non ha ancora l’ultima copia il browser chiede, anche se dopo non è cambiato niente', async () => {
  await withNewGame(async (page) => {
    await page.route('**/api/saves/1', (route) => route.abort())
    await nameField(page).fill('Via Roma')
    const failed = page.waitForEvent('requestfailed')
    await create(page).click()
    await inShop(page)
    await failed
    const asked = answering(page)
    await page.reload()
    assert.deepEqual(asked, ['beforeunload'])
    // di là c'è solo la copia di questo browser, e il sito non la prende ancora (SC-19)
    await button(page, 'Vai al menu').click()
    assert.equal(await underContinue(page), 'Via Roma, giorno 1, lunedì 07:00')
    assert.deepEqual(await shopsOf(page), [null, null, null])
    await page.unroute('**/api/saves/1')
    const saved = nextSave(page)
    await page.reload()
    await saved
    assert.deepEqual(await shopsOf(page), ['Via Roma', null, null])
  }, '/dev/entry', /ERR_FAILED|Failed to fetch|il sito non risponde/)
})

test('SC-153, PA-46: chi resta ritrova il negozio com’era, e la partita continua', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await page.keyboard.press('Space')
    await page.getByText(/^Lunedì 07:0[2-9]$/).waitFor()
    const before = minuteOf(await hour(page)), asked = answering(page, false, 4_000), saved = nextSave(page)
    await page.evaluate(() => { setTimeout(() => { location.reload() }) })
    await saved
    await page.waitForFunction(() => document.hasFocus())
    // quattro secondi di domanda sono quattro minuti di gioco: non devono passare
    const after = minuteOf(await hour(page)), [first] = await slotsOf(page)
    assert.deepEqual(asked, ['beforeunload'])
    assert.ok(after - before <= 1, `la domanda è durata ${after - before} minuti di gioco`)
    assert.ok(first && Math.floor(first.summary.now / 1_000) - before <= 1)
    // e il negozio va avanti da solo
    while (minuteOf(await hour(page)) < after + 2) await wait(50)
    assert.equal(await problem(page).count(), 0)
  })
})

test('SC-128: uscita una versione nuova, fra gli avvisi c’è «Ricarica»: prima salva, e dopo si ritrova tutto', async () => {
  await withNewGame(async (page) => {
    await page.route('**/api/play', async (route) => {
      const answer = await route.fetch()
      await route.fulfill(route.request().method() === 'POST' && answer.ok() ? { response: answer, json: { build: 'nuova' } } : { response: answer })
    })
    await createGame(page, 'Via Roma')
    const left = await play(page)
    await button(page, 'Avvisi: 1 da leggere').click()
    await page.getByText('Il gioco è stato aggiornato', { exact: true }).waitFor()
    // è solo da sapere: sotto la campana non passa niente (SC-129)
    assert.equal(await page.locator('[role=status] > div').count(), 0)
    await button(page, 'Ricarica').click()
    await button(page, 'Continua').waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${left}`)
  })
})
