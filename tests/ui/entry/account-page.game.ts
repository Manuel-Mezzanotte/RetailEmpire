// «Impostazioni › Account» mentre si gioca (SC-156): uscire e eliminare l'account. Il no del sito per ogni motivo lo prova remove-account.test.ts.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { createGame, shopsOf, slotsOf } from '../game-page/saves-page'
import { button, field, inMenu, messageOf, signUp, writeSignIn } from './entry-page'
import { withNewGame } from './new-game-page'

async function openAccount(page: Page): Promise<void> {
  await button(page, 'Impostazioni').click()
  await button(page, 'Account').click()
}

test('SC-156, PA-10, PA-11, PA-12: si leggono nome ed email; eliminando l’account si vedono le partite che spariscono e si riscrive la password; dopo, il nome è libero', async () => {
  await withNewGame(async (page, person) => {
    await createGame(page, 'Via Roma')
    await openAccount(page)
    for (const text of [person.username, person.email]) await page.getByText(text, { exact: true }).waitFor()
    await button(page, 'Elimina l’account').click()
    const asks = page.getByRole('group', { name: 'Eliminare l’account?', exact: true })
    await asks.waitFor()
    assert.match((await asks.getByRole('listitem').allInnerTexts()).join(), /Via Roma\s+Giorno 1, lunedì 07:00\s+1\.500\s€/)
    await field(page, 'La tua password').fill(`${person.password}!`)
    await page.keyboard.press('Enter')
    await page.getByText('La password non è quella giusta.').waitFor()
    assert.equal(await messageOf(page, 'La tua password'), 'La password non è quella giusta.')
    assert.equal((await slotsOf(page))[0]?.summary.shop, 'Via Roma')
    await field(page, 'La tua password').fill(person.password)
    await page.keyboard.press('Enter')
    // chi è già stato qui trova l'accesso: di qui si registra di nuovo con lo stesso nome, nel menu non c'è più niente di prima, e si gioca
    await button(page, 'Crea un account').click()
    await signUp(page, person)
    await page.getByText('Non hai ancora partite.', { exact: true }).waitFor()
    assert.equal(await button(page, 'Carica partita').count(), 0)
    await button(page, 'Nuova partita').click()
    await createGame(page, 'Via Milano')
    assert.deepEqual(await shopsOf(page), ['Via Milano', null, null])
  }, '/dev/entry', /401/)
})

test('SC-156, PA-121: «Esci dall’account» salva la partita e poi esce; se il sito non la prende lo dice, e rientrando la copia è ancora qui', async () => {
  await withNewGame(async (page, person) => {
    await createGame(page, 'Via Roma')
    await page.keyboard.press('Space')
    await page.route('**/api/saves/1', (route) => (route.request().method() === 'PUT' ? route.abort() : route.continue()))
    await openAccount(page)
    await page.waitForTimeout(600)
    await button(page, 'Esci dall’account').click()
    await page.getByText('La copia resta in questo browser e parte quando rientri.').waitFor()
    await button(page, 'Esci lo stesso').click()
    await field(page, 'Nome utente o email').waitFor()
    await page.unroute('**/api/saves/1')
    await writeSignIn(page, person.username, person.password)
    await button(page, 'Accedi').click()
    await inMenu(page).waitFor()
    // le 07:00 sono il minuto 420: ciò che si è giocato dopo la prima copia non si è perso
    assert.ok(((await slotsOf(page))[0]?.summary.now ?? 0) > 420_000)
  }, '/dev/entry', /ERR_FAILED|uscendo|Failed to fetch/)
})
