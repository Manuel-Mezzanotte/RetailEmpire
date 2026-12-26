// Il percorso della fase, come lo fa chi gioca: attraversa tutte le officine, con le regole vere e il negozio 3D vero. Lo allarga chi unisce,
// a ogni giro (docs/fasi/fase-1.md). Ciò che riguarda un'officina sola sta nelle sue prove.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { somebody } from './server/somebody'
import { withPage } from './setup/browser'
import { button, inMenu, process, signUp, writeSignIn } from './ui/entry/entry-page'
import { create, inShop, nameField } from './ui/entry/new-game-page'
import { underContinue } from './ui/game-page/saves-page'
import { lines, tablet, take } from './ui/shop-page'

/** I due arredi, contro il muro di fondo: uno in sala e uno in magazzino. `x`: dove stanno nella prima inquadratura. */
const SHELF = { name: 'Scaffale a parete piccolo', x: 555 }, RACK = { name: 'Scaffale industriale piccolo', x: 890 }
/** A che altezza della finestra si clicca: la loro casella, il pacco, e in cima all'arredo montato, dove chi ci lavora davanti non lo copre. */
const FLOOR = 199, PACK = 187, TOP = 132
/** Quanto si aspetta ciò che nel gioco dura delle ore. */
const HOURS = { timeout: 180_000 }

/** Porta il puntatore in un punto del negozio, in due mosse come una mano. */
async function aim(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.move(x + 6, y + 6)
  await page.mouse.move(x, y)
}
async function buy(page: Page, { name, x }: typeof SHELF, price: string): Promise<void> {
  await take(page, name)
  await aim(page, x, FLOOR)
  // accanto alla sagoma si legge il prezzo, e non perché lì non si può
  await page.getByText(price, { exact: true }).waitFor()
  await page.mouse.click(x, FLOOR)
}
/** Chiude ciò che è aperto e sceglie un arredo. Restituisce la sua scheda. */
async function choose(page: Page, { name, x }: typeof SHELF, y = TOP): Promise<Locator> {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await aim(page, x, y)
  await page.mouse.click(x, y)
  const card = page.getByRole('region', { name: `${name} 1`, exact: true })
  await card.waitFor()
  return card
}
/**
 * Da qui il tempo della partita corre quattro volte più in fretta: le regole fanno gli stessi passi, uno per uno, e una consegna di due ore non
 * tiene ferma la prova per due minuti. Di più non serve: in una volta sola ne recuperano al massimo cinque (src/runtime/loop.ts).
 */
const hurry = async (page: Page): Promise<void> => (await process(page, 'rules')).evaluate(() => {
  const real = performance.now.bind(performance), from = real()
  performance.now = () => from + (real() - from) * 4
})

/** Tutto ciò che si legge della merce e dei soldi, un posto alla volta: le due schede, e nel tablet i pezzi, gli ordini e il magazzino. */
async function everything(page: Page): Promise<Record<string, string[]>> {
  const shelf = await lines(await choose(page, SHELF)), rack = await lines(await choose(page, RACK))
  const products = tablet(page, 'Prodotti'), go = (name: string | RegExp): Promise<void> => products.getByRole('button', { name, exact: true }).click()
  await button(page, 'Prodotti').click()
  await go('Ordina')
  await go('Dispensa')
  const spaghetti = await lines(products.getByRole('listitem').filter({ has: page.getByText('Spaghetti', { exact: true }) }))
  await go(/^Ordini inviati/)
  await products.getByText('Nessun ordine in viaggio.').waitFor()
  await go('Magazzino')
  const stockroom = [await products.getByText(/^Posto libero/).innerText(), ...await lines(products.getByRole('table', { name: 'Magazzino' }))]
  await page.keyboard.press('Escape')
  return { bar: await lines(page.locator('header').first()), shelf, rack, spaghetti, stockroom }
}

test('il percorso, giro 2: ci si registra, si comprano due scaffali, si ordina la pasta e la si mette in vendita; riaprendo la partita ogni numero è quello di prima', async () => {
  const marta = somebody()
  await withPage('/', async (page) => {
    // chi ricarica mentre gioca risponde alla domanda del browser (SC-153)
    page.on('dialog', (dialog) => { dialog.accept().catch((error: unknown) => { assert.fail(String(error)) }) })
    await signUp(page, marta)

    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await inShop(page)
    await page.getByText('1.500 €', { exact: true }).waitFor()

    await buy(page, SHELF, '150 €')
    await page.getByText('1.350 €', { exact: true }).waitFor()
    await buy(page, RACK, '260 €')
    await page.getByText('1.090 €', { exact: true }).waitFor()

    await page.keyboard.press('Space')
    await hurry(page)
    for (const thing of [SHELF, RACK]) {
      const card = await choose(page, thing, PACK)
      await card.getByRole('button', { name: 'Monta' }).click(HOURS)
      await card.getByRole('button', { name: 'Assegna prodotto' }).waitFor(HOURS)
    }

    const shelf = await choose(page, SHELF)
    await shelf.getByRole('button', { name: 'Assegna prodotto' }).click()
    await shelf.getByRole('button', { name: /^Spaghetti/ }).click()
    await shelf.getByText('0/30', { exact: true }).waitFor()

    // due colli da 20 pacchi: 30 sullo scaffale, gli altri 10 restano da parte. Il trasporto è 1,50 € più 0,50 € a collo (ME-25)
    await button(page, 'Prodotti').click()
    const products = tablet(page, 'Prodotti'), more = products.getByRole('listitem').filter({ has: page.getByText('Spaghetti', { exact: true }) }).getByRole('button', { name: '+1 collo' })
    await more.click()
    await more.click()
    await products.getByRole('button', { name: 'Guarda e paga' }).click()
    await products.getByRole('button', { name: 'Paga 42,50 €' }).click()
    // pagato, si vede da solo che cosa sta arrivando
    await products.getByRole('table', { name: 'Ordini inviati' }).getByText('Spaghetti · 2 colli').waitFor()

    // finché la merce non arriva «Rifornisci» è spento
    await choose(page, SHELF)
    await shelf.getByRole('button', { name: 'Rifornisci' }).click(HOURS)
    await shelf.getByText('30/30', { exact: true }).waitFor(HOURS)
    await (await choose(page, RACK)).getByText('10/100', { exact: true }).waitFor(HOURS)
    await page.keyboard.press('Space')
    await page.getByText('In pausa', { exact: true }).waitFor()

    const left = await everything(page), numbers = Object.fromEntries(Object.entries(left).map(([where, read]) => [where, read.filter((line) => /\d/.test(line))]))
    const hour = /\d\d:\d\d/.exec(left.bar.join())?.[0]
    assert.deepEqual(numbers, {
      // due avvisi da leggere, livello, saldo e ora
      bar: ['2', 'Liv. 1', '0 / 130 XP', '1.047,50 €', `Lunedì ${hour} · giorno 1`],
      shelf: ['Scaffale a parete piccolo 1', '30/30', 'Pagato 150 €'],
      rack: ['Scaffale industriale piccolo 1', '10/100', 'Pagato 260 €'],
      spaghetti: ['20 pz, ne hai 40', '20,00 €', '+1 collo'],
      // due moduli da 100, con dentro 10 pezzi. Poi: in magazzino, allo scarico, in viaggio
      stockroom: ['Posto libero: 95%', '10\t0\t0'],
    })

    const same = `Via Roma, giorno 1, lunedì ${hour}`
    await page.reload()
    assert.equal(await underContinue(page), same)
    await button(page, 'Continua').click()
    await page.getByText('In pausa', { exact: true }).waitFor()
    assert.deepEqual(await everything(page), left)

    // dal negozio al menu per ora si torna solo riaprendo la pagina
    await page.reload()
    await inMenu(page).click()
    await writeSignIn(page, marta.username, marta.password)
    await button(page, 'Accedi').click()
    assert.equal(await underContinue(page), same)
  })
})
