// A gioco fermo non si ridisegna niente (PA-46), tranne quando qualcosa cambia da solo o lo cambia chi gioca. Il negozio è quello finto di
// `/dev/style`, dove la barra spaziatrice ferma il tempo e L cambia lingua.
import { test } from 'node:test'
import { withPage } from '../setup/browser'
import { changed, photo, still, stillShop } from './pictures'

test('SC-185: cambiando lingua in partita cambiano anche i nomi sulle confezioni', () =>
  withPage('/dev/style?quality=medium&x=51&z=68.4&distance=4&turn=0&from=30', async (page) => {
    const italian = await stillShop(page)
    await page.keyboard.press('KeyL')
    await photo(page, 'le confezioni sono rimaste in italiano', async (now) => (await changed(page, italian, now)) > 0.005)
    await page.keyboard.press('KeyL')
    await photo(page, 'tornando all’italiano il negozio non è quello di prima', async (now) => (await changed(page, italian, now)) === 0)
  }))

test('TECNICA, 14: un modello che arriva in pausa si vede subito, anche se il mouse sta fermo', () =>
  withPage('/dev/style?quality=medium&x=56&z=72&distance=16&turn=0&hold=fridge-single-door&late', async (page) => {
    await stillShop(page)
    await page.mouse.move(640, 400)
    const before = await still(page)
    await page.keyboard.press('KeyM')
    await photo(page, 'ciò che si ha in mano non si vede', async (now) => (await changed(page, before, now)) > 0.005)
  }))
