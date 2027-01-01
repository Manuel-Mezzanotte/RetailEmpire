// «Vendi» e «Sposta» nelle schede (capitolo 8, SC-62 e SC-43). Con le regole vere, sulla mappa piatta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { DELIVERY, FIRST, FRIDGE, FULL, openCard } from './cards-tools'
import { chosen, cutWhenLonger, hardToRead, resize, settled, tabTo, tooSmall, whereStill } from './looking'
import { balance, button, inShop, lines, point } from './shop-page'
import { card, SMALLEST, USUAL } from './states'

/** La domanda, che ha preso il posto della scheda. */
const question = (page: Page): Locator => card(page).getByRole('group', { name: /^(Vendere questo arredo\?|Sell this item\?)$/ })
/** Preme «Vendi», e dice che cosa si legge. */
async function ask(page: Page): Promise<string[]> {
  await button(page, /^(Vendi|Sell)$/).click()
  await question(page).waitFor()
  return lines(card(page))
}
/** L'angolo in alto a destra e la larghezza di un riquadro: alto è quanto serve. */
const corner = async (thing: Locator) => {
  const { x, y, width } = await whereStill(thing)
  return { x, y, width }
}

test('SC-62, CO-70, CO-71 e SC-37: «Vendi» chiede al posto della scheda: quanto torna, cioè il 30%, dove va la merce e chi resta senza un ripiano; il pulsante dice la cifra, e vendendo la scheda si chiude', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    const before = await corner(card(page))
    assert.deepEqual(await ask(page), [
      'Scaffale a parete piccolo 1', 'Ti tornano', '+45,00 €', 'Pagato 150 €', '24 pezzi', 'vanno in magazzino', 'resta senza un ripiano', 'Annulla', 'Vendi per 45,00 €',
    ])
    // è lo stesso riquadro, nello stesso posto: niente si mette sopra
    assert.deepEqual([await corner(card(page)), await card(page).count(), await page.getByRole('dialog').count()], [before, 1, 0])
    await balance(page, '11.791,65 €')
    await button(page, 'Vendi per 45,00 €').click()
    await card(page).waitFor({ state: 'detached' })
    await balance(page, '11.836,65 €')
    // lì non c'è più niente da cliccare
    const { x, y } = await point(page, 2, 2)
    await page.mouse.click(x, y)
    await page.waitForTimeout(300)
    assert.equal(await card(page).count(), 0)
    // di ciò che sta anche altrove si legge solo dove va
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    assert.deepEqual((await ask(page)).slice(1), ['Ti tornano', '+105,00 €', 'Pagato 350 €', 'Spaghetti', '35 in magazzino', 'Penne', '30 in magazzino', 'Annulla', 'Vendi per 105,00 €'])
    // l'immagine di ogni prodotto, oltre a quella dell'arredo
    assert.equal(await question(page).locator('[data-picture]').count(), 3)
  }, FULL)
})

test('SC-05 e SC-E3: con «Annulla» si ritrova la scheda com’era; il primo Esc torna alla scheda, il secondo la chiude, il terzo non fa niente; di un doppio clic su «Vendi» vale solo il primo', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    await card(page).locator('li[value="1"]').getByRole('button').first().click()
    // il prezzo degli spaghetti arriva un attimo dopo
    await card(page).getByText('1,40 €', { exact: true }).waitFor()
    const before = await lines(card(page))
    // il secondo clic cade su «Vendi per 105,00 €», che è appena comparso lì sotto
    await button(page, 'Vendi').dblclick({ delay: 60 })
    await question(page).waitFor()
    await page.waitForTimeout(400)
    assert.equal(await question(page).count(), 1)
    await button(page, 'Annulla').click()
    await question(page).waitFor({ state: 'detached' })
    assert.deepEqual(await lines(card(page)), before)
    // con la tastiera si riparte dal pulsante da cui si era venuti
    await tabTo(page, 'Vendi')
    await page.keyboard.press('Enter')
    await question(page).waitFor()
    await page.keyboard.press('Escape')
    await question(page).waitFor({ state: 'detached' })
    assert.deepEqual([await lines(card(page)), await chosen(page)], [before, 'Vendi'])
    await page.keyboard.press('Escape')
    await card(page).waitFor({ state: 'detached' })
    await page.keyboard.press('Escape')
    await balance(page, '11.791,65 €')
    // Invio conferma (SC-165)
    await openCard(page, 'Gondola doppia piccola 1', 4, 5)
    await ask(page)
    await page.keyboard.press('Enter')
    await card(page).waitFor({ state: 'detached' })
    await balance(page, '11.896,65 €')
  }, FULL)
})

test('SC-07: mentre si legge la domanda il tempo corre: i pezzi che il proprietario ha appena portato si contano subito', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    await button(page, 'Rifornisci').click()
    await card(page).getByText('Ci stai già portando la merce.').waitFor()
    assert.deepEqual((await ask(page)).slice(4, 7), ['4 pezzi', 'vanno in magazzino', 'resta senza un ripiano'])
    await page.keyboard.press('Space')
    await question(page).getByText('24 pezzi', { exact: true }).waitFor({ timeout: 30_000 })
  }, DELIVERY)
})

test('CO-75: se è l’unica cassa, o l’unico arredo con i prodotti, la domanda lo dice in una riga in più; si può vendere lo stesso', async () => {
  await inShop(async (page) => {
    await openCard(page, 'Cassa 1', 9, 9)
    assert.deepEqual(await ask(page), [
      'Cassa 1', 'Ti tornano', '+180,00 €', 'Pagato 600 €', 'È la tua unica cassa: senza, non puoi vendere niente.', '100 pezzi', 'vanno allo scarico', 'Annulla', 'Vendi per 180,00 €',
    ])
    await button(page, 'Vendi per 180,00 €').click()
    await card(page).waitFor({ state: 'detached' })
    // gli scaffali sono due e c'è un frigo: la riga c'è solo per l'ultimo che resta
    const WARNING = 'È il tuo unico arredo con i prodotti: senza, non puoi vendere niente.', told: boolean[] = []
    for (const [name, col] of [['Frigorifero a due porte 1', 8], ['Scaffale a parete piccolo 1', 2], ['Scaffale a parete piccolo 2', 3]] as const) {
      await openCard(page, name, col, 2)
      told.push((await ask(page)).includes(WARNING))
      await page.keyboard.press('Enter')
      await card(page).waitFor({ state: 'detached' })
    }
    assert.deepEqual(told, [false, false, true])
  }, FRIDGE)
})

test('SC-59 e CO-74: un arredo in viaggio si sposta, ma per venderlo si aspetta che arrivi, e si legge; un pacco si vende anche se non è montato', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await openCard(page, 'Scaffale a parete piccolo 3', 4, 2), ['Scaffale a parete piccolo 3', 'Arriva tra 1 ora', 'Sposta', 'È ancora in viaggio', 'Vendi'])
    assert.deepEqual([await button(page, 'Sposta').isEnabled(), await button(page, 'Vendi').isEnabled()], [true, false])
    // chi legge ad alta voce sente il motivo insieme al pulsante (SC-10)
    const told = await button(page, 'Vendi').getAttribute('aria-describedby')
    assert.equal(await page.locator(`[id="${told}"]`).innerText(), 'È ancora in viaggio')
    await openCard(page, 'Scaffale a parete piccolo 1', 2, 2)
    assert.deepEqual((await ask(page)).slice(1), ['Ti tornano', '+45,00 €', 'Pagato 150 €', 'Annulla', 'Vendi per 45,00 €'])
    await button(page, 'Vendi per 45,00 €').click()
    await card(page).waitFor({ state: 'detached' })
    // «Sposta» chiude la scheda e mette la cosa in mano: la barra è quella della posa
    await openCard(page, 'Scaffale a parete piccolo 3', 4, 2)
    await button(page, 'Sposta').click()
    await page.getByText('Gratis', { exact: true }).waitFor()
    assert.equal(await card(page).count(), 0)
  }, FIRST)
})

test('SC-171 e SC-183: anche nella domanda niente è troppo piccolo, si legge male o si taglia, nella finestra più piccola e nelle due lingue', async () => {
  for (const english of [false, true]) await inShop(async (page) => {
    if (english) {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
    }
    await openCard(page, english ? 'Double-door fridge 1' : 'Frigorifero a due porte 1', 8, 2)
    await resize(page, SMALLEST)
    await ask(page)
    await settled(page)
    assert.deepEqual([await tooSmall(page), await cutWhenLonger(page), await hardToRead(page)], [[], [], []])
    // l'elenco scorre, e i due pulsanti restano in vista (SC-172)
    const { y, height } = await whereStill(card(page)), sell = await whereStill(button(page, /^(Vendi per|Sell for) /))
    assert.ok(y + height <= SMALLEST.height && sell.y + sell.height < y + height, JSON.stringify({ y, height, sell }))
  }, 'show=full')
})
