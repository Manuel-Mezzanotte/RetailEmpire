// Gli scaffali del retro nel tablet (capitolo 8, SC-81), con le regole vere: gli stessi moduli e gli stessi comandi della loro scheda.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { DELIVERY, FULL } from './cards-tools'
import { chosen, resize, tabTo, where, whereStill } from './looking'
import { pages, tablet } from './products-page'
import { button, inShop, lines } from './shop-page'
import { card } from './states'

const NAME = 'Scaffale industriale piccolo'
/** Uno scaffale nell'elenco, con i suoi moduli: 1 è il primo. */
const rack = (page: Page, number: number): Locator => tablet(page).getByRole('listitem').filter({ has: page.getByRole('heading', { name: `${NAME} ${number}` }) })
const shelf = (page: Page, number: number, at: number): Locator => rack(page, number).getByRole('listitem').nth(at - 1).getByRole('button')
/** Il modulo scelto adesso, come si legge. */
const marked = async (page: Page): Promise<string[][]> => Promise.all((await tablet(page).locator('li [aria-pressed=true]').all()).map(lines))
/** «Che cosa ci metti?», a destra: c'è solo quando si è scelto un modulo. */
const pick = (page: Page): Locator => tablet(page).getByRole('region', { name: 'Che cosa ci metti?' })
const product = (page: Page, name: string): Locator => pick(page).getByRole('button', { name: new RegExp(`^${name}, fino a`) })
const view = (page: Page): Locator => tablet(page).getByRole('group', { name: 'Che cosa si vede' })
const inRacks = (run: (page: Page) => Promise<void>, how: string): Promise<void> => inShop(async (page) => {
  await button(page, 'Prodotti').click()
  await pages(page).getByRole('button', { name: 'Magazzino' }).click()
  await view(page).getByRole('button', { name: 'Scaffali' }).click()
  await whereStill(tablet(page))
  await tablet(page).getByRole('heading', { level: 3 }).first().waitFor()
  await run(page)
}, how)

test('SC-81: in «Magazzino» si passa dai prodotti agli scaffali del retro, uno per uno, con i moduli al loro posto', async () => {
  await inRacks(async (page) => {
    // la linguetta accesa è ancora «Magazzino», e si vede che cosa si guarda
    assert.equal(await pages(page).locator('[aria-current]').innerText(), 'Magazzino')
    assert.deepEqual(await view(page).getByRole('button').evaluateAll((all) => all.map((one) => [one.textContent, one.getAttribute('aria-pressed')])), [['Prodotti', 'false'], ['Scaffali', 'true']])
    assert.deepEqual(await tablet(page).getByRole('heading', { level: 3 }).allInnerTexts(), [1, 2, 3, 4, 5].map((number) => `${NAME} ${number}`))
    // quanti pezzi ci sono e quanti ce ne stanno; finché non si sceglie un modulo a destra non c'è niente
    assert.deepEqual(await lines(rack(page, 1).first()), [`${NAME} 1`, 'Spaghetti', '60 su 100', 'Penne', '72 su 100'])
    assert.deepEqual([await pick(page).count(), await marked(page)], [0, []])
    // e si torna ai prodotti
    await view(page).getByRole('button', { name: 'Prodotti' }).click()
    await tablet(page).getByRole('button', { name: /^Spaghetti/ }).waitFor()
    assert.equal(await tablet(page).getByRole('heading', { level: 3 }).count(), 0)
  }, FULL)
})

test('SC-81, SC-61, ME-38: scelto un modulo si legge che cosa ci può stare, e quanto; vale appena si sceglie, il riquadro resta aperto, e «Lascia libero» toglie il cartellino', async () => {
  await inRacks(async (page) => {
    const { y } = await where(shelf(page, 2, 1)), [now] = await lines(shelf(page, 2, 1))
    await shelf(page, 2, 1).click()
    await pick(page).waitFor()
    // le tessere si stringono per fargli posto, ma il modulo premuto resta nella sua riga: scelto si abbassa di tre punti, e basta
    assert.equal((await whereStill(shelf(page, 2, 1))).y, y + 3)
    assert.deepEqual([await marked(page), (await lines(pick(page))).slice(0, 2)], [[[now, ...(await lines(shelf(page, 2, 1))).slice(1)]], [`${NAME} 2, primo modulo`, 'Che cosa ci metti?']])
    // quanti pezzi ci stanno, dal catalogo: 100 pacchi di farina, 1.000 buste. Le uova vanno al freddo
    assert.deepEqual([(await lines(product(page, 'Farina'))).slice(-2), (await lines(product(page, 'Buste di carta'))).slice(-2)], [['Farina', 'fino a 100'], ['Buste di carta', 'fino a 1.000']])
    assert.equal(await product(page, 'Uova').count(), 0)
    // i pezzi che il negozio ha già: il riso è tutto in quel modulo, 40. L'etichetta sta sull'immagine, nell'angolo in basso a destra
    assert.deepEqual([await product(page, 'Riso').getAttribute('aria-label'), (await lines(product(page, 'Riso'))).slice(-2)], ['Riso, fino a 100, ne hai 40', ['Riso', 'fino a 100']])
    const [picture, has] = await Promise.all([product(page, 'Riso').locator('[data-picture]'), product(page, 'Riso').getByText('ne hai 40', { exact: true })].map(where))
    assert.deepEqual([has.x + has.width, has.y + has.height].map(Math.round), [picture.x + picture.width, picture.y + picture.height].map(Math.round), JSON.stringify({ picture, has }))
    assert.ok(has.x >= picture.x && has.height < picture.height / 2, JSON.stringify({ picture, has }))
    // dentro c'è ancora dell'altro: il cartellino è già il suo, e ciò che c'era resta finché non si vende (ME-50)
    await product(page, 'Farina').click()
    await shelf(page, 2, 1).getByText('Poi solo Farina').waitFor()
    assert.deepEqual([(await lines(shelf(page, 2, 1)))[0], await product(page, 'Farina').getAttribute('aria-pressed'), await pick(page).count()], [now, 'true', 1])
    await pick(page).getByRole('button', { name: 'Lascia libero' }).click()
    await shelf(page, 2, 1).getByText('Poi solo Farina').waitFor({ state: 'detached' })
    // senza cartellino non c'è niente da togliere
    await pick(page).getByRole('button', { name: 'Lascia libero' }).waitFor({ state: 'detached' })
    // un altro modulo, e l'elenco è il suo
    await shelf(page, 3, 2).click()
    await pick(page).getByText(`${NAME} 3, secondo modulo`).waitFor()
    assert.equal((await marked(page)).length, 1)
  }, FULL)
})

test('ME-39, SC-61: un posto vuoto dice «Metti un prodotto»; datogli un prodotto che aspetta allo scarico, aspetta solo quello', async () => {
  await inRacks(async (page) => {
    const empty = tablet(page).getByRole('button', { name: /^Metti un prodotto: / })
    assert.equal(await empty.count(), 6, 'tre scaffali vuoti, con due moduli l’uno')
    const spot = shelf(page, 1, 1)
    assert.equal(await spot.innerText(), 'Metti un prodotto')
    await spot.click()
    await spot.getByText('Scegli che cosa').waitFor()
    // sull'immagine, i pezzi che il negozio ha già e che non hanno un modulo
    const waiting = pick(page).getByRole('button', { name: /, ne hai \d+$/ }).first(), [, name, holds] = /^(.+), fino a ([\d.]+), ne hai \d+$/.exec(await waiting.getAttribute('aria-label') ?? '') ?? []
    assert.ok(name, 'quattro colli allo scarico, e nessuno ha un modulo')
    await waiting.click()
    await spot.getByText(name).waitFor()
    assert.deepEqual((await lines(spot)).slice(0, 2), [name, `0 su ${holds}`])
    await pick(page).getByRole('button', { name: 'Lascia libero' }).click()
    await spot.getByText('Scegli che cosa').waitFor()
  }, DELIVERY)
})

test('SC-81, SC-167: Esc toglie prima il riquadro e poi il tablet; chi lo ha aperto con la tastiera riparte dal suo modulo', async () => {
  await inRacks(async (page) => {
    await shelf(page, 1, 2).focus()
    await page.keyboard.press('Enter')
    await pick(page).waitFor()
    await tabTo(page, 'Chiudi l’elenco')
    await page.keyboard.press('Escape')
    await pick(page).waitFor({ state: 'detached' })
    assert.match(await chosen(page), /^Penne/)
    // la ✕ fa lo stesso
    await shelf(page, 1, 2).click()
    await pick(page).getByRole('button', { name: 'Chiudi l’elenco' }).click()
    await pick(page).waitFor({ state: 'detached' })
    assert.deepEqual(await marked(page), [])
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
  }, FULL)
})

test('SC-161: cliccando il nome di uno scaffale il tablet si chiude, la telecamera ci va e si apre la sua scheda; con «‹» si ritrova tutto com’era', async () => {
  await inRacks(async (page) => {
    await shelf(page, 3, 2).click()
    await pick(page).waitFor()
    const [about] = await lines(pick(page))
    await rack(page, 3).getByRole('button', { name: `${NAME} 3`, exact: true }).click()
    await tablet(page).waitFor({ state: 'detached' })
    await card(page).waitFor()
    assert.ok((await lines(card(page))).includes(`${NAME} 3`), JSON.stringify(await lines(card(page))))
    await button(page, 'Indietro: Magazzino').click()
    await pick(page).waitFor()
    assert.deepEqual((await lines(pick(page)))[0], about)
    // chiuso e riaperto, si riparte da qui (SC-14)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('2')
    await rack(page, 3).waitFor()
    assert.equal(await view(page).locator('[aria-pressed=true]').innerText(), 'Scaffali')
  }, FULL)
})

test('SC-81, SC-171: alla misura più piccola il riquadro e gli scaffali stanno uno accanto all’altro, e l’elenco dei prodotti scorre fino all’ultimo', async () => {
  await inRacks(async (page) => {
    for (const size of [{ width: 1152, height: 620 }, { width: 1440, height: 900 }]) {
      await resize(page, size)
      if (await pick(page).count() === 0) await shelf(page, 1, 1).click()
      const about = `a ${size.width} × ${size.height}`, right = await whereStill(pick(page)), left = await where(rack(page, 2)), whole = await where(tablet(page))
      assert.ok(left.x + left.width <= right.x && right.x + right.width <= whole.x + whole.width && right.y + right.height <= whole.y + whole.height, `${about}: ${JSON.stringify({ left, right, whole })}`)
      assert.ok(left.width >= 250, `${about}: uno scaffale è largo ${left.width}, e i suoi moduli non si leggono`)
      const last = product(page, 'Buste di carta')
      await last.scrollIntoViewIfNeeded()
      const { y, height } = await where(last)
      assert.ok(y + height <= right.y + right.height, `${about}: le buste finiscono a ${y + height}`)
    }
  }, FULL)
})
