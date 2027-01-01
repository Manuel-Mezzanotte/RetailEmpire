// Un account gioca in una finestra alla volta (PA-105…107), e l'accesso che finisce (PA-122, PA-125), nel browser: due schede vere, il processo dei salvataggi vero e il sito vero.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { somebody } from '../../server/somebody'
import { button, inMenu, signUp, writeSignIn } from '../entry/entry-page'
import { inShop, withNewGame } from '../entry/new-game-page'
import { createGame, hour, nextSave, play, shopsOf, show, slotsOf, stop, underContinue } from './saves-page'

const notice = (page: Page, title: string): Locator => page.getByRole('alertdialog', { name: title, exact: true })
const elsewhere = (page: Page): Locator => notice(page, 'La partita è aperta in un’altra finestra.')
const moved = (page: Page): Locator => notice(page, 'La partita continua in un’altra finestra.')
const press = (where: Locator, name: string): Promise<void> => where.getByRole('button', { name, exact: true }).click()
/** Una seconda scheda dello stesso browser, già nel menu. */
async function second(page: Page): Promise<Page> {
  const other = await page.context().newPage()
  await other.goto(new URL('/dev/entry', page.url()).href)
  await inMenu(other).waitFor()
  return other
}
/** Quando si è salvato l'ultima volta: «11:22». */
async function lastAt(page: Page): Promise<string> {
  const at = new Date((await slotsOf(page))[0]?.savedAt ?? NaN), two = (n: number) => String(n).padStart(2, '0')
  return `${two(at.getHours())}:${two(at.getMinutes())}`
}

test('PA-106, PA-107: la seconda scheda chiede prima di aprire; con «Continua qui» la prima si ferma subito, e «Conserva questa copia» la mette nello slot 2', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const other = await second(page)
    await other.getByRole('button', { name: /^Continua/ }).click()
    await elsewhere(other).waitFor()
    assert.ok(await elsewhere(other).getByText(`Ultimo salvataggio alle ${await lastAt(page)}.`, { exact: true }).isVisible())
    // «Annulla» non cambia niente, da nessuna delle due parti
    await press(elsewhere(other), 'Annulla')
    await elsewhere(other).waitFor({ state: 'detached' })
    assert.equal(await moved(page).count(), 0)

    await page.bringToFront()
    await play(page, /^Lunedì 07:0[2-9]$/)
    await other.getByRole('button', { name: /^Continua/ }).click()
    await press(elsewhere(other), 'Continua qui')
    await inShop(other)
    await moved(page).waitFor()
    const now = await hour(page)
    // ciò che era successo qui dopo l'ultima copia non si perde
    await press(moved(page), 'Conserva questa copia')
    await inMenu(page).waitFor()
    await page.waitForResponse((answer) => answer.url().endsWith('/api/saves/2') && answer.request().method() === 'PUT').catch(() => {})
    const [, kept] = await slotsOf(page)
    assert.deepEqual([await shopsOf(page), Math.floor((kept?.summary.now ?? 0) / 1_000) % 60], [['Via Roma', 'Via Roma', null], Number(now.slice(-2))])
    await other.close()
  }, '/dev/entry', /409/)
})

test('PA-107, PA-105: «Riprendila qui» riporta la partita nella prima scheda; chiusa la scheda che gioca, l’altra apre senza domande', async () => {
  await withNewGame(async (page) => {
    await createGame(page, 'Via Roma')
    const other = await second(page)
    await other.getByRole('button', { name: /^Continua/ }).click()
    await press(elsewhere(other), 'Continua qui')
    await inShop(other)
    await moved(page).waitFor()
    await press(moved(page), 'Riprendila qui')
    await moved(page).waitFor({ state: 'detached' })
    await inShop(page)
    await moved(other).waitFor()
    await other.close()
    await page.bringToFront()
    await play(page, /^Lunedì 07:0[1-9]$/)
    const now = await stop(page), third = await second(page)
    page.on('dialog', (dialog) => { dialog.accept().catch(() => {}) })
    await page.goto('/api/session')
    await third.reload()
    await inMenu(third).waitFor()
    assert.equal(await underContinue(third), `Via Roma, giorno 1, lunedì ${now}`)
    await third.getByRole('button', { name: /^Continua/ }).click()
    await third.getByText(`Lunedì ${now}`, { exact: true }).first().waitFor()
    assert.equal(await elsewhere(third).count(), 0)
    await third.close()
  }, '/dev/entry', /40[09]/)
})

test('PA-122, PA-125, SC-27: uscendo dall’account in un’altra scheda la partita si ferma e chiede l’accesso; con un altro account non si riapre, rientrando ciò che aspettava parte', async () => {
  await withNewGame(async (page, marta) => {
    const again = notice(page, 'Per salvare serve di nuovo l’accesso.')
    await createGame(page, 'Via Roma')
    const other = await second(page), luca = somebody()
    await button(other, 'Esci dall’account').click()
    await button(other, 'Accedi').waitFor()
    await page.bringToFront()
    await play(page, /^Lunedì 07:0[2-9]$/)
    // cambiando scheda parte una copia: è lei che scopre che non si è più dentro
    await show(page, false)
    await again.waitFor()
    await show(page, true)
    const now = await hour(page)
    await again.getByLabel('Password', { exact: true }).fill(`${marta.password}!`)
    await press(again, 'Accedi')
    await again.getByText('Nome utente, email o password non corretti.', { exact: true }).waitFor()

    // entra un altro: si legge di chi è la partita, e non si riapre
    await other.goto(new URL('/dev/entry', page.url()).href)
    await button(other, 'Crea un account').click()
    await signUp(other, luca)
    await again.getByText(`Questa partita è dell’account ${marta.username}: entra con quello.`, { exact: true }).waitFor({ timeout: 40_000 })
    await other.close()

    await again.getByLabel('Password', { exact: true }).fill(marta.password)
    const saved = nextSave(page)
    await press(again, 'Accedi')
    await saved
    await again.waitFor({ state: 'detached' })
    assert.equal(Math.floor(((await slotsOf(page))[0]?.summary.now ?? 0) / 1_000) % 60, Number(now.slice(-2)))
  }, '/dev/entry', /40[19]/)
})

test('PA-125, SC-192: «Torna all’accesso» chiude la partita, e la copia parte quando rientra lo stesso account', async () => {
  await withNewGame(async (page, marta) => {
    await createGame(page, 'Via Roma')
    await page.context().clearCookies()
    await play(page, /^Lunedì 07:0[2-9]$/)
    await show(page, false)
    const again = notice(page, 'Per salvare serve di nuovo l’accesso.')
    await again.waitFor()
    await show(page, true)
    const now = await hour(page)
    await again.getByText('La copia resta in questo browser e parte quando rientri.', { exact: true }).waitFor()
    await press(again, 'Torna all’accesso')
    await writeSignIn(page, marta.username, marta.password)
    await button(page, 'Accedi').click()
    await inMenu(page).waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${now}`)
    assert.equal(Math.floor(((await slotsOf(page))[0]?.summary.now ?? 0) / 1_000) % 60, Number(now.slice(-2)))
  }, '/dev/entry', /401/)
})
