// «Il computer fa fatica» (SC-154), dall'avviso alla qualità più bassa. Quando il negozio 3D lo dice lo provano tests/world/frame-rate.test.ts.
import { test } from 'node:test'
import { button } from '../entry/entry-page'
import { withNewGame } from '../entry/new-game-page'
import { createGame } from './saves-page'

/** Per la pagina fra due fotogrammi passano sempre 60 millesimi, cioè 16 al secondo; ma arrivano in fretta, e la prova non dura mezzo minuto. */
const STRUGGLE = `(() => {
  let now = performance.now()
  window.requestAnimationFrame = (next) => setTimeout(() => next(now += 60), 4)
})()`

test('SC-154, SC-131: se il computer fa fatica la campana lo dice; un clic apre «Gioco», e scelta «Bassa» l’avviso non c’è più', async () => {
  await withNewGame(async (page) => {
    await page.evaluate(STRUGGLE)
    await createGame(page, 'Via Roma')
    await button(page, 'Avvisi: 1 da leggere').click()
    await page.getByText('Con la qualità Bassa il negozio scorre meglio.', { exact: true }).waitFor()
    await button(page, 'Il computer fa fatica').click()
    const low = page.getByRole('dialog', { name: 'Impostazioni' }).getByRole('button', { name: 'Bassa', exact: true })
    await low.click()
    await page.keyboard.press('Escape')
    await page.keyboard.press('n')
    await page.getByText('Nessun avviso.', { exact: true }).waitFor()
  })
})
