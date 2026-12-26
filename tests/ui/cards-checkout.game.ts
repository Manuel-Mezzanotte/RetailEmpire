// La scheda di una cassa con «Servi» (capitolo 8, SC-59). Le regole vere la daranno appena c'è la fila: fino ad allora si guarda con quelle
// finte, e con i loro due esempi, tre clienti che aspettano e una cassa appena montata, senza buste.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { openCard } from './cards-tools'
import { cutWhenLonger, hardToRead, resize, settled, tooSmall, where, whereStill } from './looking'
import { button, inShop, lines } from './shop-page'
import { card, SMALLEST, USUAL } from './states'

const openCheckout = (page: Page, english = false): Promise<string[]> => openCard(page, english ? 'Checkout 1' : 'Cassa 1', 9, 9)
/** Il colore di «Servi» e quello di «Rifornisci»: verde è la mossa che ci si aspetta. */
const colors = async (page: Page): Promise<string[]> => {
  await settled(page)
  return Promise.all(['Servi', 'Rifornisci'].map((name) => button(page, name).evaluate((node) => getComputedStyle(node).backgroundColor)))
}

test('SC-59: di una cassa si leggono la fila, da quanto aspetta il primo, gli scontrini di oggi e le buste; è verde «Servi» se c’è la fila e nessuno la serve, «Rifornisci» se mancano le buste', async () => {
  let green = '', white = ''
  await inShop(async (page) => {
    assert.deepEqual(await openCheckout(page), [
      'Cassa 1', 'Non serve nessuno: 3 clienti aspettano.', 'In fila', '3', 'Il primo aspetta da', '4 minuti', 'Scontrini di oggi', '38', 'Buste', '340 su 500',
      'Servi', 'Rifornisci', 'Pagato 600 €', 'Sposta', 'Prima finisci la fila', 'Vendi',
    ]);
    [green, white] = await colors(page)
    assert.notEqual(green, white)
  }, 'show=full')
  await inShop(async (page) => {
    assert.deepEqual(await openCheckout(page), [
      'Cassa 1', 'Qui mancano le buste di carta.', 'In fila', '0', 'Il primo aspetta da', '—', 'Scontrini di oggi', '0', 'Buste', '0 su 500',
      'Servi', 'Rifornisci', 'Pagato 600 €', 'Sposta', 'Vendi',
    ])
    assert.deepEqual(await colors(page), [white, green])
  }, 'show=empty')
})

test('SC-57 e SC-59: «Servi» manda il proprietario alla cassa; al suo posto si legge «Ci stai andando.» e poi «Ci sei tu.», e la scheda non si muove', async () => {
  await inShop(async (page) => {
    // lo si manda a prendere delle penne: la cassa resta senza nessuno
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    await button(page, 'Rifornisci').click()
    await card(page).getByText('Ci stai già portando la merce.').waitFor()
    await page.keyboard.press('Space')
    // quanto basta perché sia già lontano
    await page.waitForTimeout(2_500)
    assert.deepEqual((await openCheckout(page)).slice(8, 12), ['Buste', '340 su 500', 'Servi', 'Rifornisci'])
    const all = async () => [await whereStill(card(page)), await where(button(page, 'Buste')), await where(button(page, 'Rifornisci')), await where(button(page, 'Vendi'))], before = await all(), pressing = await where(button(page, 'Servi'))
    await button(page, 'Servi').click()
    for (const says of ['Ci stai andando.', 'Ci sei tu.']) {
      const line = card(page).getByText(says, { exact: true })
      await line.waitFor({ timeout: 30_000 })
      assert.deepEqual([await button(page, 'Servi').count(), (await where(line)).y, await all()], [0, pressing.y, before], says)
    }
    assert.equal((await lines(card(page)))[1], 'Tutto a posto.')
  })
})

test('SC-171 e SC-183: nella scheda di una cassa niente è troppo piccolo, si legge male o si taglia, nella finestra più piccola e nelle due lingue', async () => {
  for (const english of [false, true]) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    const read = await openCheckout(page, english)
    assert.equal(read[1], english ? 'Nobody is serving: 3 customers are waiting.' : 'Non serve nessuno: 3 clienti aspettano.')
    await resize(page, SMALLEST)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
    // ci sta tutta senza scorrere
    assert.ok(await card(page).evaluate((one) => [one, ...one.querySelectorAll('*')].every((node) => node.scrollHeight <= node.clientHeight + 1 || getComputedStyle(node).overflowY !== 'auto')))
  }, 'show=full')
})
