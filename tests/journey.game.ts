// Il percorso della fase, come lo fa chi gioca: attraversa tutte le officine, con le regole vere e il negozio 3D vero. Lo allarga chi unisce,
// a ogni giro (docs/fasi/fase-1.md). Ciò che riguarda un'officina sola sta nelle sue prove.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { somebody } from './server/somebody'
import { withPage } from './setup/browser'
import { button, inMenu, process, signUp, writeSignIn } from './ui/entry/entry-page'
import { create, inShop, nameField } from './ui/entry/new-game-page'
import { answers, load, plain, question, slot, underContinue } from './ui/game-page/saves-page'
import { lines, tablet, take } from './ui/shop-page'

/** Una cosa del negozio: come si chiama la sua scheda, e dove si clicca nella prima inquadratura. */
interface Spot { readonly card: string; readonly x: number; readonly y: number }
/** I due arredi, contro il muro di fondo: uno in sala e uno in magazzino. Si cliccano in cima, dove chi ci lavora davanti non li copre. */
const SHELF: Spot = { card: 'Scaffale a parete piccolo 1', x: 555, y: 132 }, RACK: Spot = { card: 'Scaffale industriale piccolo 1', x: 890, y: 132 }
/** La cassa, in mezzo alla sala. */
const TILL: Spot = { card: 'Cassa 1', x: 600, y: 360 }
/** Il primo dei sei posti dei colli. */
const DOCK: Spot = { card: 'Scarico', x: 930, y: 420 }
/** Più in basso, la casella dei due arredi; e un po' sopra il loro pacco, finché non sono montati. */
const FLOOR = 199, PACK = 187
/** Quanto si aspetta ciò che nel gioco dura delle ore. */
const HOURS = { timeout: 180_000 }

/** Porta il puntatore in un punto del negozio, in due mosse come una mano. */
async function aim(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.move(x + 6, y + 6)
  await page.mouse.move(x, y)
}
async function buy(page: Page, name: string, { x, y }: Pick<Spot, 'x' | 'y'>, price: string): Promise<void> {
  await take(page, name)
  await aim(page, x, y)
  // accanto alla sagoma si legge il prezzo, e non perché lì non si può
  await page.getByText(price, { exact: true }).waitFor()
  await page.mouse.click(x, y)
}
/** Chiude ciò che è aperto, torna alla prima inquadratura e clicca una cosa del negozio. Restituisce la sua scheda. */
async function choose(page: Page, { card: name, x, y }: Spot): Promise<Locator> {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  // una scheda che si apre può spostare la vista, che poi torna con un breve volo: è arrivata quando accanto al puntatore si legge quella cosa
  await page.keyboard.press('0')
  const pointed = page.getByText(new RegExp(`^${name}( · |$)`))
  for (let looks = 0; looks < 200 && !await pointed.count(); looks++) {
    await aim(page, x, y)
    await page.waitForTimeout(50)
  }
  await page.mouse.click(x, y)
  const card = page.getByRole('region', { name, exact: true })
  await card.waitFor()
  return card
}
/** Chiude ciò che è aperto e apre «Partita», nelle impostazioni. */
async function openSaves(page: Page): Promise<void> {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await button(page, 'Impostazioni').click()
  await tablet(page, 'Impostazioni').waitFor()
}
/** Monta un arredo, appena è arrivato, e aspetta il pulsante di quando è pronto. Restituisce la sua scheda. */
async function assemble(page: Page, thing: Spot, ready = 'Assegna prodotto'): Promise<Locator> {
  const card = await choose(page, thing)
  await card.getByRole('button', { name: 'Monta' }).click(HOURS)
  await card.getByRole('button', { name: ready }).waitFor(HOURS)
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

test('il percorso, fino al primo scontrino: si comprano due scaffali, si ordina la pasta, la si porta in magazzino e poi in sala; riaprendo la partita, o ricaricandola dopo aver venduto lo scaffale, ogni numero è quello di prima; poi una cassa, le buste, si apre e si serve', async () => {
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

    await buy(page, 'Scaffale a parete piccolo', { x: SHELF.x, y: FLOOR }, '150 €')
    await page.getByText('1.350 €', { exact: true }).waitFor()
    await buy(page, 'Scaffale industriale piccolo', { x: RACK.x, y: FLOOR }, '260 €')
    await page.getByText('1.090 €', { exact: true }).waitFor()

    await page.keyboard.press('Space')
    await hurry(page)
    const shelf = await assemble(page, { ...SHELF, y: PACK })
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
    // pagato, si vede da solo che cosa sta arrivando, finché non arriva
    await products.getByRole('table', { name: 'Ordini inviati' }).getByText('Spaghetti · 2 colli').waitFor()
    await products.getByText('Nessun ordine in viaggio.').waitFor(HOURS)

    // nel retro non c'è ancora uno scaffale, quindi i colli restano allo scarico (ME-36): si monta, e si portano dentro
    await (await choose(page, DOCK)).getByText('Qui ci sono 2 colli.', { exact: true }).waitFor()
    await assemble(page, { ...RACK, y: PACK })
    const dock = await choose(page, DOCK)
    await dock.getByRole('button', { name: 'Porta in magazzino' }).click()
    await dock.getByText('Qui non c’è niente.', { exact: true }).waitFor(HOURS)
    await (await choose(page, RACK)).getByText('40/100', { exact: true }).waitFor()

    await (await choose(page, SHELF)).getByRole('button', { name: 'Rifornisci' }).click()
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

    // si chiude la pagina di colpo, e riaprendola non si è perso niente
    const same = `Via Roma, giorno 1, lunedì ${hour}`
    await page.reload()
    assert.equal(await underContinue(page), same)
    await button(page, 'Continua').click()
    await page.getByText('In pausa', { exact: true }).waitFor()
    assert.deepEqual(await everything(page), left)

    // per provare una cosa si salva, e se va male si ricarica (decisione 57): si vende lo scaffale, e la pasta torna in magazzino
    await openSaves(page)
    await slot(page, 2).getByRole('button', { name: 'Salva qui', exact: true }).click()
    await question(page, 'Salva nello slot 2').getByRole('button', { name: 'Salva', exact: true }).click()
    await slot(page, 2).getByText('Via Roma', { exact: true }).waitFor()
    await choose(page, SHELF)
    await shelf.getByRole('button', { name: 'Vendi', exact: true }).click()
    await shelf.getByRole('button', { name: 'Vendi per 45 €', exact: true }).click()
    await page.getByText('1.092,50 €', { exact: true }).waitFor()
    await (await choose(page, RACK)).getByText('40/100', { exact: true }).waitFor()
    await openSaves(page)
    await load(page, 2).click()
    const asks = question(page, `Torni al giorno 1, lunedì ${hour}.`)
    assert.deepEqual([plain(await asks.getByText(/^Si perde/).innerText()), await answers(asks)],
      [`Si perde Via Roma, giorno 1, lunedì ${hour}, 1.092,50 €.`, [`Torna al giorno 1, ${hour}`, 'Conservala nello slot 3', 'Annulla']])
    await asks.getByRole('button', { name: `Torna al giorno 1, ${hour}` }).click()
    await tablet(page, 'Impostazioni').waitFor({ state: 'detached' })
    assert.deepEqual(await everything(page), left)

    // si esce, e si rientra con il proprio account
    await openSaves(page)
    await button(page, 'Esci').click()
    await inMenu(page).click()
    await writeSignIn(page, marta.username, marta.password)
    await button(page, 'Accedi').click()
    assert.equal(await underContinue(page), same)

    // il primo scontrino: una cassa, un collo di buste, «Apri ora», e si serve chi arriva
    await button(page, 'Continua').click()
    await page.getByText('In pausa', { exact: true }).waitFor()
    await buy(page, 'Cassa compatta', TILL, '600 €')
    await page.getByText('447,50 €', { exact: true }).waitFor()
    await button(page, 'Prodotti').click()
    await products.getByRole('button', { name: 'Ordina', exact: true }).click()
    await products.getByRole('button', { name: 'Materiali', exact: true }).click()
    await products.getByRole('button', { name: '+1 collo' }).click()
    await products.getByRole('button', { name: 'Guarda e paga' }).click()
    // cento buste a 5 centesimi, e il trasporto di un collo
    await products.getByRole('button', { name: 'Paga 7,00 €' }).click()
    await products.getByRole('table', { name: 'Ordini inviati' }).getByText('Buste di carta · 1 collo').waitFor()
    await page.getByText('440,50 €', { exact: true }).first().waitFor()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Space')
    await hurry(page)
    const till = await assemble(page, TILL, 'Rifornisci')
    await till.getByText('0 su 500', { exact: true }).waitFor()
    // le buste entrano da sole nel modulo libero (ME-36), e da lì si portano alla cassa
    await till.getByRole('button', { name: 'Rifornisci' }).click(HOURS)
    await till.getByText('100 su 500', { exact: true }).waitFor(HOURS)
    await button(page, 'Chiuso').click()
    await button(page, 'Apri ora').click()
    await page.getByRole('region', { name: 'Aperto fino alle 20:00.', exact: true }).waitFor()
    await (await choose(page, TILL)).getByRole('button', { name: 'Servi', exact: true }).click()
    await page.getByText('440,50 €', { exact: true }).waitFor({ state: 'detached', ...HOURS })
    await page.keyboard.press('Space')
    await page.getByText('In pausa', { exact: true }).waitFor()

    // un pacco di spaghetti costa 1,40 €: i soldi salgono di tanti pacchi interi, che non sono più sullo scaffale (CL-92). Chi è ancora in giro
    // ne può avere altri, non ancora pagati (CL-62)
    const bar = await lines(page.locator('header').first()), money = bar.find((line) => line.endsWith('€')) ?? '', cents = Number(money.replace(/[^\d]/g, ''))
    const gone = 30 - Number(/^\d+/.exec((await lines(await choose(page, SHELF))).find((line) => line.endsWith('/30')) ?? '')?.[0]), sold = (cents - 44_050) / 140
    assert.ok(Number.isInteger(sold) && sold >= 1 && sold <= gone, `saldo ${money}, e dallo scaffale mancano ${gone} pacchi`)
    assert.ok(!bar.includes('0 / 130 XP'), 'uno scontrino dà esperienza (SV-01)')
  })
})
