// Si può perdere una partita, o vederne una sbagliata? Le situazioni vere che le altre prove non toccano, con due browser, il sito vero e la
// memoria vera del browser: la risposta che si perde e la scheda che muore, un altro account, ciò che si elimina, le partite di formati vecchi.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { BrowserContext, Locator, Page } from 'playwright-core'
import { FORMAT } from '../../../src/rules'
import { somebody, type Person } from '../../server/somebody'
import { button, inMenu, process, signUp, writeSignIn } from '../entry/entry-page'
import { inShop, LISTEN, withNewGame } from '../entry/new-game-page'
import { createGame, fileIn, hour, nextSave, play, saveElsewhere, shopsOf, show, slotsOf, stop, underContinue } from './saves-page'

/** Ciò di cui la pagina si lamenta quando la rete manca, l'accesso è finito, o una scheda muore. */
const EXPECTED = /ERR_|Failed to fetch|il sito non|40[0139]|crash/i
const notice = (page: Page, title: string): Locator => page.getByRole('alertdialog', { name: title, exact: true })
const minuteIn = async (page: Page, slot: 1 | 2 | 3): Promise<string> => `07:${String(Math.floor(((await slotsOf(page))[slot - 1]?.summary.now ?? 0) / 1_000) % 60).padStart(2, '0')}`
/** La scheda muore di colpo, come se il computer si spegnesse: non può dire niente a nessuno. */
async function crash(page: Page): Promise<void> {
  const dead = page.waitForEvent('crash')
  await page.goto('chrome://crash').catch(() => {})
  await dead
  await page.close()
}
async function again(context: BrowserContext): Promise<Page> {
  const next = await context.newPage()
  await next.addInitScript(LISTEN)
  await next.goto('/dev/entry')
  return next
}
/** Ciò che i salvataggi fanno quando una finestra che ancora non c'è glielo chiederà: si parla dritto al loro processo, e si aspetta che abbia finito. */
const tell = async (page: Page, question: object): Promise<unknown> => (await process(page, 'saves')).evaluate(`new Promise((done) => {
  const post = self.postMessage.bind(self)
  self.postMessage = (said, give) => { if (said.n === -1) done(said.reply ?? said.message); post(said, give) }
  self.onmessage({ data: ${JSON.stringify({ n: -1, ...question })} })
})`)
/** Di chi sono le copie che la memoria vera del browser tiene ancora, archivio per archivio. */
const kept = (page: Page): Promise<Record<string, string[]>> => page.evaluate(`(async () => {
  const done = (asked) => new Promise((yes, no) => { asked.onsuccess = () => yes(asked.result); asked.onerror = () => no(asked.error) })
  const db = await done(indexedDB.open('retail-empire')), found = {}
  for (const name of ['copies', 'last', 'visits']) found[name] = (await done(db.transaction(name).objectStore(name).getAll())).map(({ player }) => player)
  found.files = (await done(db.transaction('files').objectStore('files').getAll())).map(({ save }) => save)
  db.close()
  return found
})()`)
const playerOf = (page: Page): Promise<string> => page.evaluate('window.__said.findLast(({ kind }) => kind === "start").player')

test('PA-102, PA-105, PA-120: si perde la risposta di una copia, la rete se ne va e la scheda muore di colpo: riaprendo c’è l’ultima, senza domande', async () => {
  await withNewGame(async (page) => {
    const context = page.context()
    await createGame(page, 'Via Roma')
    // la prima copia arriva ma non lo si sa; quelle dopo non partono nemmeno
    let reached = 0
    await context.route('**/api/saves/1', async (route) => {
      if (route.request().method() !== 'PUT') return route.fallback()
      if (reached++ === 0) await route.fetch()
      await route.abort()
    })
    for (const until of [/^Lunedì 07:0[1-4]$/, /^Lunedì 07:0[5-9]$/]) {
      await play(page, until)
      await stop(page)
      await show(page, false)
      await show(page, true)
      await page.waitForTimeout(500)
    }
    const now = await hour(page)
    assert.ok(reached > 0 && await minuteIn(page, 1) < now)
    await crash(page)
    await context.unroute('**/api/saves/1')

    const next = await again(context)
    await inMenu(next).waitFor()
    assert.equal(await underContinue(next), `Via Roma, giorno 1, lunedì ${now}`)
    await button(next, 'Continua').click()
    await next.getByText(`Lunedì ${now}`, { exact: true }).waitFor()
    assert.deepEqual([await next.getByRole('alertdialog').count(), (await kept(next)).copies], [0, []])
  }, '/dev/entry', EXPECTED)
})

test('PA-106, PA-107, PA-108: due browser: uno gioca senza rete e muore, l’altro intanto va avanti; nello slot 1 resta la seconda, e la prima si ritrova', async () => {
  await withNewGame(async (page, marta) => {
    const context = page.context(), browser = context.browser()
    assert.ok(browser)
    await createGame(page, 'Via Roma')
    await context.setOffline(true)
    await play(page, /^Lunedì 07:0[5-9]$/)
    const mine = await stop(page)
    await show(page, false)
    await page.waitForTimeout(500)

    const other = await browser.newContext({ baseURL: new URL(page.url()).origin, locale: 'it-IT' }), there = await again(other)
    await button(there, 'Ho già un account').click()
    await writeSignIn(there, marta.username, marta.password)
    await button(there, 'Accedi').click()
    await button(there, 'Continua').click()
    await notice(there, 'La partita è aperta in un’altra finestra.').getByRole('button', { name: 'Continua qui' }).click()
    await inShop(there)
    await play(there, /^Lunedì 07:0[1-3]$/)
    const theirs = await stop(there)
    // esce, e il sito lo sa: finché sembra che di là si giochi, la copia di qui aspetta
    const left = there.waitForResponse((answer) => answer.request().method() === 'DELETE' && answer.url().endsWith('/api/play'))
    await button(there, 'Impostazioni').click()
    await button(there, 'Esci').click()
    await inMenu(there).waitFor()
    await left
    await other.close()

    await crash(page)
    await context.setOffline(false)
    const next = await again(context), differs = notice(next, 'Sul sito c’è una copia diversa.')
    await differs.waitFor()
    await differs.getByText(`Giorno 1, lunedì ${mine}`).waitFor()
    await differs.getByRole('button', { name: 'Conserva questa copia' }).click()
    await inMenu(next).waitFor()
    assert.deepEqual([await minuteIn(next, 1), await minuteIn(next, 2)], [theirs, mine])
  }, '/dev/entry', EXPECTED)
})

test('PA-125, PA-121: finito l’accesso entra un altro account e gioca; la copia del primo non si vede, e parte quando rientra lui', async () => {
  await withNewGame(async (page, marta) => {
    const out = notice(page, 'Per salvare serve di nuovo l’accesso.'), luca = somebody()
    await createGame(page, 'Via Roma')
    await page.context().clearCookies()
    await play(page, /^Lunedì 07:0[2-9]$/)
    await show(page, false)
    await out.waitFor()
    await show(page, true)
    const now = await hour(page)
    await out.getByRole('button', { name: 'Torna all’accesso' }).click()
    await button(page, 'Crea un account').click()
    await signUp(page, luca)
    assert.equal(await button(page, 'Carica partita').count(), 0)
    await button(page, 'Nuova partita').click()
    await createGame(page, 'Via Milano')
    page.on('dialog', (dialog) => { dialog.accept().catch(() => {}) })
    await page.reload()
    await inMenu(page).click()
    await enter(page, marta)
    assert.deepEqual([await underContinue(page), await shopsOf(page), await minuteIn(page, 1)], [`Via Roma, giorno 1, lunedì ${now}`, ['Via Roma', null, null], now])
    await inMenu(page).click()
    await enter(page, luca)
    assert.deepEqual(await shopsOf(page), ['Via Milano', null, null])
  }, '/dev/entry', EXPECTED)
})
async function enter(page: Page, { username, password }: Person): Promise<void> {
  await writeSignIn(page, username, password)
  await button(page, 'Accedi').click()
  await inMenu(page).waitFor()
}

test('PA-122, PA-104: se finisce l’accesso e nemmeno il browser riesce a scrivere, non si legge che la copia resta qui: si chiede di tenere aperta la pagina', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    await page.context().clearCookies()
    // a disco pieno il browser annulla ciò che si stava scrivendo
    await (await process(page, 'saves')).evaluate('void (IDBObjectStore.prototype.put = function () { try { this.transaction.abort() } catch {} return {} })')
    await play(page, /^Lunedì 07:0[1-9]$/)
    await show(page, false)
    const out = notice(page, 'Per salvare serve di nuovo l’accesso.')
    await out.getByText('La partita non si salva. Tieni aperta questa pagina.', { exact: true }).waitFor()
    assert.equal(await out.getByText('La copia resta in questo browser', { exact: false }).count(), 0)
  }, '/dev/entry', /AbortError|il browser non|salvataggi|40[01]/)
})

test('PA-98, PA-121: eliminato lo slot 1 da un’altra scheda mentre qui si gioca, la partita aperta non sparisce: si chiede, e «Rimettila lì» la rimanda', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const other = await again(page.context())
    await inMenu(other).waitFor()
    const saw = (await slotsOf(page))[0]?.save ?? null
    assert.equal(await tell(other, { kind: 'erase', slot: 1, saw, copies: [] }), 'done')
    assert.deepEqual(await shopsOf(page), [null, null, null])
    await other.close()
    await page.bringToFront()
    await play(page, /^Lunedì 07:0[1-9]$/)
    await show(page, false)
    const erased = notice(page, 'Lo slot 1 è stato eliminato, ma in questo browser ce n’è ancora una copia.')
    await erased.waitFor()
    await show(page, true)
    const now = await hour(page), saved = nextSave(page)
    await erased.getByRole('button', { name: 'Rimettila lì' }).click()
    await saved
    assert.deepEqual([await shopsOf(page), await minuteIn(page, 1)], [['Via Roma', null, null], now])
  }, '/dev/entry', EXPECTED)
})

test('PA-12, PA-125: eliminato l’account con una copia che aspetta, chi gioca torna all’accesso; da questo browser se ne va tutto il suo, e niente degli altri', async () => {
  await withNewGame(async (page, marta) => {
    // prima resta qui una copia di Marta, poi entra Luca e ne resta una anche sua
    const waits = async (): Promise<string> => {
      await page.route('**/api/saves/1', (route) => (route.request().method() === 'PUT' ? route.abort() : route.fallback()))
      await play(page, /^Lunedì 07:0[1-9]$/)
      await show(page, false)
      await page.waitForTimeout(500)
      await show(page, true)
      return playerOf(page)
    }
    page.on('dialog', (dialog) => { dialog.accept().catch(() => {}) })
    await createGame(page, 'Via Roma')
    const first = await waits(), luca = somebody()
    await page.context().clearCookies()
    await page.reload()
    await page.unroute('**/api/saves/1')
    await button(page, 'Crea un account').click()
    await signUp(page, luca)
    await button(page, 'Nuova partita').click()
    await createGame(page, 'Via Milano')
    const second = await waits()
    assert.deepEqual((await kept(page)).copies.toSorted(), [first, second].toSorted())

    // un altro computer elimina l'account di Luca: qui la partita si ferma, e non si può rientrare
    const gone = await page.context().request.fetch('/api/account', { method: 'DELETE', data: { password: luca.password }, headers: { 'x-player': second, origin: new URL(page.url()).origin } })
    assert.equal(gone.status(), 200)
    await page.unroute('**/api/saves/1')
    await show(page, false)
    const out = notice(page, 'Per salvare serve di nuovo l’accesso.')
    await out.waitFor()
    await show(page, true)
    assert.equal(await tell(page, { kind: 'wipe' }), 'done')
    const { files, ...players } = await kept(page)
    assert.deepEqual([players.copies, players.visits, players.last.includes(second), files.length], [[first], [first], false, 1])
    await out.getByRole('button', { name: 'Torna all’accesso' }).click()
    await enter(page, marta)
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${await minuteIn(page, 1)}`)
    assert.notEqual(await minuteIn(page, 1), '07:00')
  }, '/dev/entry', EXPECTED)
})

test('salvataggi, 3: una partita di ogni formato già uscito si apre dal menu, si gioca, si salva con il formato di adesso e si riapre', async () => {
  // le partite di un formato si mettono da parte quando non cambia più: finché quello di adesso non c'è, l'ultimo è il più alto che si trova
  const folder = path.resolve(import.meta.dirname, '../../saves'), last = Math.max(0, ...readdirSync(folder).map((file) => Number(/^first-day\.format-(\d+)\.json$/.exec(file)?.[1] ?? 0)))
  assert.ok(last >= FORMAT - 1, `l’ultima partita messa da parte è di formato ${last}, e il gioco scrive il ${FORMAT}`)
  for (let format = 1; format <= last; format++) {
    await withNewGame(async (page) => {
      await createGame(page, 'Via Roma')
      // quelle messe da parte vengono dalle partite pronte, e al posto del codice hanno un nome: il sito non lo prenderebbe
      const game = randomUUID(), text = readFileSync(path.join(folder, `first-day.format-${format}.json`), 'utf8').replaceAll('ready-first-day', game)
      await saveElsewhere(page, 1, { shop: 'La vecchia', format, file: new Uint8Array(gzipSync(text)) })
      page.on('dialog', (dialog) => { dialog.accept().catch(() => {}) })
      await page.reload()
      await button(page, 'Continua').click()
      const clock = page.getByText(/^Lunedì \d\d:\d\d$/).first()
      await clock.waitFor()
      const before = await hour(page), saved = nextSave(page)
      await page.keyboard.press('Space')
      for (let tries = 0; tries < 100 && await hour(page) === before; tries++) await page.waitForTimeout(50)
      const now = await stop(page)
      await show(page, false)
      await saved
      const written = JSON.parse(gunzipSync(await fileIn(page, 1)).toString()) as { readonly format: number; readonly game: string }
      assert.deepEqual([written.format, written.game], [FORMAT, game], `formato ${format}`)
      await page.reload()
      await button(page, 'Continua').click()
      await page.getByText(`Lunedì ${now}`, { exact: true }).waitFor()
    }, '/dev/entry', EXPECTED)
  }
})
