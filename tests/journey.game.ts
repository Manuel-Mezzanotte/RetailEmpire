// Il percorso della fase, come lo fa chi gioca: attraversa tutte le officine, con le regole vere e il negozio 3D vero. Lo allarga chi unisce,
// a ogni giro (docs/fasi/fase-1.md). Ciò che riguarda un'officina sola sta nelle sue prove.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { nameOf } from '../src/catalog'
import { openReady } from '../src/ready'
import type { State } from '../src/rules'
import type { PersonState } from '../src/rules/state'
import { whoIs } from '../src/shared/names'
import { somebody } from './server/somebody'
import { withPage } from './setup/browser'
import { button, inMenu, process, signUp, writeSignIn } from './ui/entry/entry-page'
import { create, inShop, nameField } from './ui/entry/new-game-page'
import { answers, load, plain, question, slot, underContinue } from './ui/game-page/saves-page'
import { Twins, euro, inLot, playing, seenAt } from './ui/real-shop'
import { lines, tablet, take } from './ui/shop-page'

/** Una cosa del negozio: come si chiama la sua scheda, e dove si clicca nella prima inquadratura. */
interface Spot { readonly card: string; readonly x: number; readonly y: number }
/** I due arredi, contro il muro di fondo: uno in sala e uno in magazzino. Si cliccano in cima, dove chi ci lavora davanti non li copre. */
const SHELF: Spot = { card: 'Scaffale a parete piccolo 1', x: 555, y: 132 }, RACK: Spot = { card: 'Scaffale industriale piccolo 1', x: 890, y: 132 }
/** La cassa, in mezzo alla sala: chi ci lavora le sta davanti, e la copre tutta tranne una striscia larga dieci punti a destra. Si clicca lì. */
const TILL: Spot = { card: 'Cassa 1', x: 612, y: 342 }
/** La casella della cassa: lì si posa, e lì sta il suo pacco finché non è montata. */
const TILL_FLOOR = { x: 600, y: 360 }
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
  // una partita si riapre con la vista di com'era: i punti sono quelli della prima inquadratura
  await page.keyboard.press('0')
  await aim(page, x, y)
  // accanto alla sagoma si legge il prezzo, e non perché lì non si può
  await page.getByText(price, { exact: true }).waitFor()
  await page.mouse.click(x, y)
}
/** Chiude ciò che è aperto, torna alla prima inquadratura e clicca una cosa del negozio. Restituisce la sua scheda. */
async function choose(page: Page, { card: name, x, y }: Spot): Promise<Locator> {
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  // una scheda che si apre può spostare la vista: 0 la riporta com'era, e da lì accanto al puntatore si legge quella cosa
  await page.keyboard.press('0')
  const pointed = page.getByText(new RegExp(`^${name}( · |$)`))
  for (const end = Date.now() + 60_000; !await pointed.count();) {
    assert.ok(Date.now() < end, `nel punto ${x}, ${y} non c'è «${name}»`)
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
async function assemble(page: Page, thing: Spot, ready = 'Metti un prodotto'): Promise<Locator> {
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

/** Aspetta che in una scheda, o in una pagina, si leggano queste righe, una sotto l'altra. */
async function reads(thing: Locator, ...wanted: string[]): Promise<void> {
  const all = `\n${wanted.join('\n')}\n`, end = Date.now() + HOURS.timeout
  for (;;) {
    const now = await lines(thing)
    if (`\n${now.join('\n')}\n`.includes(all)) return
    assert.ok(Date.now() < end, `aspettavo «${wanted.join(', ')}» e leggo «${now.join(', ')}»`)
    await thing.page().waitForTimeout(100)
  }
}
/** Mette nel carrello dei colli di un prodotto, lo apre e paga: `total` è scritto sul pulsante. */
async function order(page: Page, product: string, crates: number, total: string): Promise<Locator> {
  const products = tablet(page, 'Prodotti')
  await products.getByRole('button', { name: `Aggiungi ${product}`, exact: true }).click()
  for (let more = 1; more < crates; more++) await products.getByRole('button', { name: `Un collo in più: ${product}`, exact: true }).click()
  await products.getByRole('button', { name: 'Guarda e paga' }).click()
  await products.getByRole('button', { name: `Paga ${total}`, exact: true }).click()
  // pagato, si vede da solo che cosa sta arrivando
  const truck = products.getByRole('list', { name: 'Ordini inviati' }).getByRole('listitem').filter({ hasText: product }).first()
  await truck.getByText(crates === 1 ? '1 collo' : `${crates} colli`, { exact: true }).waitFor()
  return products
}

/** Tutto ciò che si legge della merce e dei soldi, un posto alla volta: le due schede, e nel tablet i pezzi, gli ordini, il magazzino e i suoi scaffali. */
async function everything(page: Page): Promise<Record<string, string[]>> {
  const pasta = await choose(page, SHELF)
  // il prezzo e la scorta sono della pagina del prodotto, che arriva un attimo dopo
  await pasta.getByText('1,40 €', { exact: true }).waitFor()
  const shelf = await lines(pasta), rack = await lines(await choose(page, RACK))
  const products = tablet(page, 'Prodotti'), go = (name: string | RegExp): Promise<void> => products.getByRole('button', { name, exact: true }).click()
  await button(page, 'Prodotti').click()
  await go('Ordina')
  await go('Dispensa')
  const spaghetti = await lines(products.getByRole('listitem').filter({ has: page.getByText('Spaghetti', { exact: true }) }))
  await go(/^Ordini inviati/)
  await products.getByText('Nessun ordine in viaggio.').waitFor()
  await go('Magazzino')
  const room = products.getByText(/^Libero/), stockroom = [plain(await room.innerText()), ...await lines(products.getByRole('listitem').first())]
  await go('Scaffali')
  const racks = await lines(products.getByRole('listitem').first())
  await page.keyboard.press('Escape')
  // la campana no: se il computer fa fatica conta anche quell'avviso, che riaprendo non c'è ancora
  const bar = await lines(page.locator('header').first())
  return { bar: bar.slice(bar.indexOf('Livello 1')), shelf, rack, spaghetti, stockroom, racks }
}

test('il percorso, fino al primo scontrino: si comprano due scaffali, si ordina la pasta, la si porta in magazzino e poi in sala; riaprendo la partita, o ricaricandola dopo aver venduto lo scaffale, ogni numero è quello di prima; poi una cassa, le buste, si apre e si serve', async () => {
  const marta = somebody()
  await withPage('/', async (page) => {
    // con «riduci movimento» i voli della vista sono salti (AS-107): un clic non cade mentre il negozio si sta ancora spostando
    await page.emulateMedia({ reducedMotion: 'reduce' })
    // chi ricarica mentre gioca risponde alla domanda del browser (SC-153)
    page.on('dialog', (dialog) => { dialog.accept().catch((error: unknown) => { assert.fail(String(error)) }) })
    await signUp(page, marta)

    await button(page, 'Nuova partita').click()
    await nameField(page).fill('Via Roma')
    await create(page).click()
    await inShop(page)
    await page.getByText('1.500,00 €', { exact: true }).waitFor()

    await buy(page, 'Scaffale a parete piccolo', { x: SHELF.x, y: FLOOR }, '150 €')
    await page.getByText('1.350,00 €', { exact: true }).waitFor()
    await buy(page, 'Scaffale industriale piccolo', { x: RACK.x, y: FLOOR }, '260 €')
    await page.getByText('1.090,00 €', { exact: true }).waitFor()

    await page.keyboard.press('Space')
    await hurry(page)
    const shelf = await assemble(page, { ...SHELF, y: PACK })
    await shelf.getByRole('button', { name: 'Metti un prodotto' }).click()
    await shelf.getByRole('button', { name: /^Spaghetti/ }).click()
    await reads(shelf, 'Spaghetti', '1,40 €', '0', 'su 30')

    // due colli da 20 pacchi: 30 sullo scaffale, gli altri 10 restano da parte. Il trasporto è 1,50 € più 0,50 € a collo (ME-25)
    await button(page, 'Prodotti').click()
    const products = await order(page, 'Spaghetti', 2, '42,50 €')
    await products.getByText('Nessun ordine in viaggio.').waitFor(HOURS)

    // nel retro non c'è ancora uno scaffale, quindi i colli restano allo scarico (ME-36): si monta, e si portano dentro
    const free = ['Libero', 'posto vuoto']
    await reads(await choose(page, DOCK), 'Scarico', 'Spaghetti', '20 pezzi', 'Spaghetti', '20 pezzi', ...free, ...free, ...free, ...free, 'Nel retro non c’è ancora uno scaffale: la merce resta allo scarico.')
    await assemble(page, { ...RACK, y: PACK }, 'Metti un prodotto, primo modulo')
    const dock = await choose(page, DOCK)
    await dock.getByRole('button', { name: 'Porta in magazzino' }).click()
    // 40 pezzi su due moduli da 100: ne resta l'80%
    await reads(dock, 'Scarico', ...free, ...free, ...free, ...free, ...free, ...free, 'In magazzino', 'libero l’80%')
    await reads(await choose(page, RACK), 'Spaghetti', '40 su 100')

    await (await choose(page, SHELF)).getByRole('button', { name: 'Rifornisci' }).click()
    await reads(shelf, 'Spaghetti', '1,40 €', '30', 'su 30', '10', 'in magazzino')
    await reads(await choose(page, RACK), 'Spaghetti', '10 su 100')
    await page.keyboard.press('Space')
    await page.getByText('In pausa', { exact: true }).waitFor()

    const left = await everything(page), numbers = Object.fromEntries(Object.entries(left).map(([where, read]) => [where, read.filter((line) => /\d/.test(line))]))
    const hour = /\d\d:\d\d/.exec(left.bar.join())?.[0]
    assert.deepEqual(numbers, {
      // livello, saldo e ora
      bar: ['Livello 1', '0 / 130 XP', '1.047,50 €', `Lunedì ${hour}`, 'giorno 1'],
      shelf: ['Scaffale a parete piccolo 1', '1,40 €', '30', 'su 30', '10', 'Pagato 150 €'],
      rack: ['Scaffale industriale piccolo 1', '10 su 100', 'Pagato 260 €'],
      spaghetti: ['20,00 €', '20 pezzi, ne hai 40'],
      // due moduli da 100, con dentro 10 pezzi. Poi: in magazzino, allo scarico, in viaggio
      stockroom: ['Libero il 95%', '10', '0', '0'],
      racks: ['Scaffale industriale piccolo 1', '10 su 100'],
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
    await shelf.getByRole('button', { name: 'Vendi per 45,00 €', exact: true }).click()
    await page.getByText('1.092,50 €', { exact: true }).waitFor()
    await reads(await choose(page, RACK), 'Spaghetti', '40 su 100')
    await openSaves(page)
    await load(page, 2).click()
    const asks = question(page, `Torni al giorno 1, lunedì ${hour}.`)
    assert.deepEqual([plain(await asks.getByText(/^Si perde/).innerText()), await answers(asks)],
      [`Si perde Via Roma, giorno 1, lunedì ${hour}, 1.092,50 €.`, [`Torna al giorno 1, ${hour}`, 'Conservala nello slot 3', 'Annulla']])
    await asks.getByRole('button', { name: `Torna al giorno 1, ${hour}` }).click()
    await tablet(page, 'Impostazioni').waitFor({ state: 'detached' })
    // il negozio si riapre da capo, e finché non si vede i tasti non fanno niente
    await page.getByText('In pausa', { exact: true }).waitFor()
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
    await buy(page, 'Cassa compatta', TILL_FLOOR, '600 €')
    await page.getByText('447,50 €', { exact: true }).waitFor()
    await button(page, 'Prodotti').click()
    await products.getByRole('button', { name: 'Ordina', exact: true }).click()
    await products.getByRole('button', { name: 'Materiali', exact: true }).click()
    // cento buste a 5 centesimi, e il trasporto di un collo
    await order(page, 'Buste di carta', 1, '7,00 €')
    await page.getByText('440,50 €', { exact: true }).first().waitFor()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Space')
    await hurry(page)
    const till = await assemble(page, { ...TILL, ...TILL_FLOOR }, 'Rifornisci')
    await till.getByText('Mancano le buste', { exact: true }).waitFor()
    // le buste entrano da sole nel modulo libero (ME-36), e da lì si portano alla cassa
    await till.getByRole('button', { name: 'Rifornisci' }).click(HOURS)
    await till.getByText('100', { exact: true }).waitFor(HOURS)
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
    const pasta = await lines(await choose(page, SHELF)), gone = 30 - Number(pasta[pasta.indexOf('su 30') - 1]), sold = (cents - 44_050) / 140
    assert.ok(Number.isInteger(sold) && sold >= 1 && sold <= gone, `saldo ${money}, e dallo scaffale mancano ${gone} pacchi`)
    assert.ok(!bar.includes('0 / 130 XP'), 'uno scontrino dà esperienza (SV-01)')
  })
})

/** Chi è in fila, fermo nella sua casella da almeno cinque minuti: la scena è sempre un attimo indietro, e chi si è appena fermato lo mostra ancora in cammino. */
const isStill = ({ now }: State, { from, since, visit }: PersonState): boolean => from === null && visit?.leaving === false && now - since >= 5_000
/** Clicca un cliente fermo dove lo si vede, e dà ciò che si legge nella sua scheda. */
async function customerCard(page: Page, twins: Twins, who: PersonState, name: string): Promise<string[]> {
  const [col, row] = inLot(who.cell), card = page.getByRole('region', { name, exact: true })
  for (const up of [1.3, 1.5, 1, 0.7]) for (const aside of [0, 0.2, -0.2]) {
    await twins.nothingOpen()
    const { x, y } = seenAt(page, col + aside, row, up)
    await page.mouse.move(x + 6, y + 6)
    await page.mouse.move(x, y)
    await page.waitForTimeout(100)
    await page.mouse.click(x, y)
    if (await card.waitFor({ timeout: 5_000 }).then(() => true, () => false)) return lines(card)
  }
  return assert.fail(`${name} non si trova in ${col}, ${row}`)
}

test('il percorso, «Chi entra»: una famiglia prende un carrello fuori e un cliente un cestino dentro; dalla scheda della famiglia si legge la lista, con ciò che manca', async () => {
  const state = openReady('neighbourhood'), came = state.now, family = state.people.find(({ visit }) => visit?.party?.errand === 'cart')?.id ?? assert.fail('nella partita pronta una famiglia va a prendere un carrello')
  await playing(state, async (page) => {
    const twins = await Twins.of(page, state, 12), mother = (at: State): PersonState => at.people.find(({ id }) => id === family) ?? assert.fail()
    let now = await twins.until('la famiglia spinge il carrello', (at) => mother(at).visit?.party?.carrier === 'cart' && mother(at).visit?.party?.errand === null)
    now = await twins.until('la famiglia ha finito la lista, ed è ferma in fila', (at) => isStill(at, mother(at)) && mother(at).visit?.list.every(({ went }) => went !== null) === true)
    const { party, list, taken, group } = mother(now).visit ?? assert.fail()
    assert.ok(list.some(({ went }) => went === 'missing') && list.some(({ went }) => went === 'taken'), 'le manca qualcosa, e qualcosa ha preso')
    const read = await customerCard(page, twins, mother(now), whoIs(now.seed, group).name), all = read.join(' / '), after = (name: string): string => read[read.indexOf(name) + 1]
    assert.ok(read.some((line) => line.startsWith(`Famiglia di ${party?.people}, `)), all)
    assert.equal(after('Nel carrello'), euro(taken.reduce((sum, { units, price }) => sum + units * price, 0), true), all)
    assert.equal(after('Trovati'), `${list.filter(({ went }) => went === 'taken' || went === 'similar').length} su ${list.length}`, all)
    for (const { product, went } of list) {
      // al posto di un articolo può aver preso un simile, e allora si legge quello (CL-52)
      if (went === 'similar') continue
      assert.ok(read.includes(nameOf(product).it), `${nameOf(product).it}: ${all}`)
      if (went === 'missing') assert.match(after(nameOf(product).it), /^manca(no)?$/, all)
      if (went === 'taken') assert.match(after(nameOf(product).it), /^\d+,\d\d €$/, all)
    }
    await twins.nothingOpen()
    await twins.until('un cliente arrivato adesso è entrato e ha preso un cestino', (at) => at.people.some(({ visit }) => visit?.party?.carrier === 'basket' && visit.party.errand === null && visit.party.came > came && visit.party.entered !== null))
  })
})
