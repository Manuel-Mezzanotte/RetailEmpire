// L'account, dal browser al database. Girano anche contro l'immagine Docker, prima che vada sul mini PC (`npm run verify:image`).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withPage } from '../setup/browser'
import { button, field, inMenu, signUp, writeSignIn } from '../ui/entry/entry-page'
import { somebody } from './somebody'

test('PA-01, PA-07, PA-09, SC-18: ci si registra e si è già dentro; si esce, e si rientra con il nome o con l’email', async () => {
  const marta = somebody()
  await withPage('/', async (page) => {
    // chi non è mai entrato da qui vede prima la registrazione
    await signUp(page, marta)
    // chi è ancora collegato va diritto al menu, e aprire la pagina conta come «uso»: da lì ripartono i trenta giorni
    const used = page.waitForResponse((response) => response.request().method() === 'GET' && new URL(response.url()).pathname === '/api/session')
    await page.reload()
    await inMenu(page).waitFor()
    assert.equal((await used).status(), 200)
    for (const who of [marta.username.toUpperCase(), ` ${marta.email} `]) {
      await inMenu(page).click()
      await button(page, 'Accedi').waitFor()
      // da qui si è già entrati: anche riaprendo si vede l'accesso
      await page.reload()
      await button(page, 'Accedi').waitFor()
      assert.equal(await field(page, 'Email').count(), 0)
      await writeSignIn(page, who, marta.password)
      await button(page, 'Accedi').click()
      await inMenu(page).waitFor()
    }
  })
  // un altro browser non sa niente di lei
  await withPage('/', async (page) => { await button(page, 'Registrati').waitFor() })
})

test('PA-10: niente si cambia e niente si recupera: gli indirizzi della libreria non rispondono', async () => {
  await withPage('/', async (page) => {
    await signUp(page, somebody())
    const { origin } = new URL(page.url())
    for (const address of ['sign-up/email', 'sign-in/email', 'sign-in/username', 'get-session', 'update-user', 'change-password', 'change-email', 'request-password-reset', 'reset-password', 'delete-user']) {
      for (const method of ['GET', 'POST']) {
        const response = await page.request.fetch(`/api/auth/${address}`, { method, headers: { origin }, ...(method === 'POST' && { data: {} }) })
        assert.equal(response.status(), 404, `${method} ${address}`)
      }
    }
  })
})
