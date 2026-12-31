// Una partita, dal browser al database e ritorno, con il negozio vero. Gira anche contro l'immagine Docker, prima che vada sul mini PC
// (`npm run verify:image`): lì il sito non scrive su disco e non è root. Ogni regola dei salvataggi ha le sue prove in tests/ui/game-page.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withPage } from '../setup/browser'
import { button, inMenu, signUp, writeSignIn } from '../ui/entry/entry-page'
import { create, inShop, nameField } from '../ui/entry/new-game-page'
import { play, slot, stop, underContinue } from '../ui/game-page/saves-page'
import { somebody } from './somebody'

test('PA-86, PA-15, PA-99: una partita si gioca, si salva uscendo e si riapre da un altro computer com’era, con la sua immagine; un altro account non la vede', async () => {
  const marta = somebody()
  let left = ''
  await withPage('/', async (page) => {
    await signUp(page, marta)
    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await inShop(page)
    await play(page, /^Lunedì 07:0[2-9]$/)
    left = await stop(page)
    await button(page, 'Impostazioni').click()
    await button(page, 'Esci').click()
    await inMenu(page).waitFor()
  })
  await withPage('/', async (page) => {
    await button(page, 'Ho già un account').click()
    await writeSignIn(page, marta.username, marta.password)
    await button(page, 'Accedi').click()
    await inMenu(page).waitFor()
    assert.equal(await underContinue(page), `Via Roma, giorno 1, lunedì ${left}`)
    await button(page, 'Carica partita').click()
    const picture = slot(page, 1).locator('img')
    await picture.waitFor()
    assert.ok(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth)) > 0)
    await slot(page, 1).getByRole('button', { name: 'Carica', exact: true }).click()
    await page.getByText(`Lunedì ${left}`, { exact: true }).waitFor()
    await page.getByText('1.500,00 €', { exact: true }).waitFor()

    // chi entra dopo, nello stesso browser, ha i suoi tre slot
    await page.reload()
    await inMenu(page).click()
    await button(page, 'Crea un account').click()
    await signUp(page, somebody())
    await page.getByText('Non hai ancora partite.', { exact: true }).waitFor()
    assert.equal(await button(page, 'Carica partita').count(), 0)
  })
})
