// Il percorso della fase, come lo fa chi gioca: attraversa tutte le officine, con le regole vere e il negozio 3D vero. Lo allarga chi unisce,
// a ogni giro (docs/fasi/fase-1.md). Ciò che riguarda un'officina sola sta nelle sue prove.
import { test } from 'node:test'
import { somebody } from './server/somebody'
import { withPage } from './setup/browser'
import { button, inMenu, signUp, writeSignIn } from './ui/entry/entry-page'
import { create, inShop, nameField } from './ui/entry/new-game-page'

test('il percorso, giro 1: ci si registra, si crea una partita, si compra uno scaffale, si esce e si rientra', async () => {
  const marta = somebody()
  await withPage('/', async (page) => {
    await signUp(page, marta)

    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await inShop(page)
    await page.getByText('1.500 €', { exact: true }).waitFor()

    await button(page, 'Costruisci').click()
    await page.getByRole('listitem').filter({ hasText: 'Scaffale a parete piccolo' }).getByRole('button', { name: 'Compra' }).click()
    // in mezzo alla finestra c'è la sala, vuota: accanto alla sagoma si legge il prezzo, e non perché lì non si può
    await page.mouse.move(640, 360)
    await page.getByText('150 €', { exact: true }).waitFor()
    await page.mouse.click(640, 360)
    await page.getByText('1.350 €', { exact: true }).waitFor()
    // l'arredo è dove si è cliccato
    await page.mouse.move(645, 345)
    await page.getByText('Scaffale a parete piccolo 1 · in arrivo').waitFor()

    // dal negozio al menu per ora si torna solo riaprendo la pagina, e la partita non resta: i salvataggi arrivano nel giro 2
    await page.reload()
    await inMenu(page).click()
    await writeSignIn(page, marta.username, marta.password)
    await button(page, 'Accedi').click()
    await inMenu(page).waitFor()
  })
})
