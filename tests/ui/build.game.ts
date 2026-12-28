// «Costruisci» nel tablet: le categorie, i riquadri, la pagina di un arredo, ciò che il tablet ricorda (capitolo 8, SC-70…SC-75).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { FURNITURE, nameOf } from '@/catalog'
import symbols from '@/shared/symbols/shop.json'
import { resize, where, whereStill } from './looking'
import { button, inShop } from './shop-page'

const tablet = (page: Page): Locator => page.getByRole('dialog', { name: 'Costruisci' })
const inTablet = (run: (page: Page) => Promise<void>, how = ''): Promise<void> => inShop(async (page) => {
  await page.keyboard.press('1')
  await whereStill(tablet(page))
  await run(page)
}, how)
const boxes = (page: Page): Locator => tablet(page).getByRole('listitem')
const box = (page: Page, name: string): Locator => boxes(page).filter({ has: page.getByRole('button', { name, exact: true }) })
/** I nomi degli arredi in vista, nell'ordine in cui si leggono. */
const shown = (page: Page): Promise<string[]> => boxes(page).evaluateAll((all) => all.map((node) => node.querySelector('button')?.textContent ?? ''))
const plain = (text: string): string => text.replaceAll('\u00a0', ' ')
const lines = async (thing: Locator): Promise<string[]> => plain(await thing.innerText()).split('\n').map((line) => line.trim()).filter(Boolean)
const choose = (page: Page, category: string): Promise<void> => tablet(page).getByRole('navigation', { name: 'Categorie' }).getByRole('button', { name: category, exact: true }).click()

test('SC-70: in cima al tablet, da sinistra, il simbolo, le sezioni, il saldo, l’ora con la pausa e la ✕; le due barre restano dietro, sfocate, e non si usano', async () => {
  await inTablet(async (page) => {
    const head = tablet(page).locator('header').first()
    const parts = [head.locator('svg').first(), head.getByRole('button', { name: 'Costruisci' }), head.getByText('2.450 €'), head.getByText('Mercoledì 10:00'), head.getByText('In pausa'),
      head.getByRole('button', { name: 'Fai ripartire' }), head.getByRole('button', { name: 'Chiudi' })]
    const places = await Promise.all(parts.map(where))
    places.slice(1).forEach(({ x }, at) => assert.ok(x >= places[at].x + places[at].width, `${at + 2}ª voce fuori posto: ${JSON.stringify(places)}`))
    // la sezione ha un'icona e il nome
    assert.equal(await parts[1].locator('svg').isVisible(), true)
    const behind = page.locator('header').first().locator('xpath=ancestor::*[@inert]')
    assert.equal(await behind.count(), 1)
    assert.match(await behind.evaluate((node) => getComputedStyle(node).filter), /^blur\(\d/)
    // un clic sulla pausa che si intravede dietro non la preme: chiude il tablet, come ogni clic fuori
    const { x, y, width, height } = await page.locator('header').first().getByRole('button', { name: 'Fai ripartire' }).evaluate((node) => { const { x, y, width, height } = node.getBoundingClientRect(); return { x, y, width, height } })
    await page.mouse.click(x + width / 2, y + height / 2)
    await tablet(page).waitFor({ state: 'detached' })
    assert.equal(await button(page, 'Fai ripartire').count(), 1)
  })
})

test('AS-48: nell’angolo del tablet c’è il simbolo scelto per il negozio', async () => {
  const paths = Object.values(symbols) as string[]
  // la partita delle regole finte ha il primo, quella nuova delle pagine di sviluppo il terzo
  for (const [how, symbol] of [['', 0], ['game=new', 2]] as const) {
    await inTablet(async (page) => { assert.equal(await tablet(page).locator('header svg path').first().getAttribute('d'), paths[symbol], how) }, how)
  }
})

test('SC-73: le categorie con dentro qualcosa, dall’alto, e ognuna mostra i suoi arredi', async () => {
  await inTablet(async (page) => {
    const names = await tablet(page).getByRole('navigation', { name: 'Categorie' }).getByRole('button').allInnerTexts()
    assert.deepEqual(names, ['Tutto', 'Scaffali', 'Refrigerazione', 'Casse', 'Magazzino', 'Strutture'])
    const all = await shown(page)
    assert.equal(all.length, 8)
    const each: Readonly<Record<string, string[]>> = {
      Scaffali: ['Scaffale a parete piccolo', 'Scaffale a parete grande', 'Gondola doppia piccola'],
      Refrigerazione: ['Frigorifero a una porta', 'Frigorifero a due porte'],
      Casse: ['Cassa compatta'],
      Magazzino: ['Scaffale industriale piccolo', 'Scaffale refrigerato'],
    }
    for (const [category, wanted] of Object.entries(each)) {
      await choose(page, category)
      assert.deepEqual(await shown(page), wanted, category)
      assert.equal(await tablet(page).getByText(wanted.length === 1 ? '1 articolo' : `${wanted.length} articoli`, { exact: true }).count(), 1)
    }
    assert.deepEqual(Object.values(each).flat().sort(), all.toSorted())
  })
})

test('SC-72: gli arredi stanno in riquadri, a pagine: «1 / 34»; alle due estremità la freccia che non serve non si vede, e con una pagina sola non ce n’è nessuna', async () => {
  // l'elenco come sarà alla fine: tutto il catalogo, dal codice 001
  const all = FURNITURE.toSorted((a, b) => Number(a.code) - Number(b.code)).map(({ id }) => nameOf(id).it)
  await inTablet(async (page) => {
    const next = button(page, 'Pagina dopo'), back = button(page, 'Pagina prima'), last = Math.ceil(all.length / 8)
    const at = (page_: number): Promise<void> => tablet(page).getByText(`${page_} / ${last}`, { exact: true }).waitFor()
    await at(1)
    assert.deepEqual([await shown(page), await back.isVisible(), await next.isVisible()], [all.slice(0, 8), false, true])
    const still = await where(next)
    await next.click()
    await at(2)
    assert.deepEqual([await shown(page), await back.isVisible()], [all.slice(8, 16), true])
    // le frecce non si spostano sotto il mouse
    assert.deepEqual(await where(next), still)
    for (let page_ = 3; page_ <= last; page_++) await next.click()
    await at(last)
    assert.deepEqual([await shown(page), await next.isVisible()], [all.slice(8 * (last - 1)), false])
    await back.click()
    await at(last - 1)
    // cercando si riparte dalla prima pagina, e se una basta il numero non c'è
    await tablet(page).getByRole('searchbox').fill('cassa')
    const found = all.filter((name) => name.toLowerCase().includes('cassa'))
    assert.deepEqual(await shown(page), found.slice(0, 8))
    assert.equal(await tablet(page).getByText(/^\d+ \/ \d+$/).count(), found.length > 8 ? 1 : 0)
    await tablet(page).getByRole('searchbox').fill('cassa compatta')
    await tablet(page).getByText('1 articolo').waitFor()
    assert.equal(await tablet(page).getByText(/^\d+ \/ \d+$/).count(), 0)
    // allargando la finestra in una pagina ce ne stanno 6 × 3: il primo che si vedeva si vede ancora
    await tablet(page).getByRole('searchbox').fill('')
    for (let times = 0; times < 5; times++) await next.click()
    await at(6)
    await resize(page, { width: 1920, height: 1080 })
    const wide = await shown(page)
    assert.equal(wide.length, 18)
    assert.ok(wide.includes(all[40]), wide.join(', '))
  }, 'show=later')
})

test('SC-74: in un riquadro si leggono immagine, nome, misure, quanti prodotti tiene e, sulla stessa riga, prezzo e «Compra»', async () => {
  await inTablet(async (page) => {
    const wanted: Readonly<Record<string, readonly [size: string, price: string]>> = {
      'Scaffale a parete piccolo': ['1 × 1 · un prodotto', '150 €'], 'Scaffale a parete grande': ['2 × 1 · un prodotto', '380 €'], 'Gondola doppia piccola': ['2 × 1 · fino a 2 prodotti', '350 €'],
      'Frigorifero a una porta': ['1 × 1 · fino a 5 prodotti', '1.000 €'], 'Frigorifero a due porte': ['2 × 1 · fino a 10 prodotti', '1.250 €'], 'Cassa compatta': ['1 × 1', '600 €'],
      'Scaffale industriale piccolo': ['1 × 1 · fino a 2 prodotti', '260 €'], 'Scaffale refrigerato': ['2 × 1 · fino a 2 prodotti', '900 €'],
    }
    for (const [name, [size, price]] of Object.entries(wanted)) {
      const one = box(page, name)
      assert.deepEqual(await lines(one), [name, size, price, 'Compra'])
      const picture = one.locator('[aria-hidden]').first(), [around, image, cost, buy] = await Promise.all([one, picture, one.getByText(price, { exact: true }), one.getByRole('button', { name: 'Compra' })].map(where))
      assert.match(await picture.evaluate((node) => getComputedStyle(node).backgroundImage), /^url\("blob:|^url\("data:/, `${name}: senza immagine`)
      assert.ok(image.y < around.y + 20 && Math.abs(cost.y + cost.height / 2 - buy.y - buy.height / 2) < 3 && buy.x > cost.x + cost.width, `${name}: ${JSON.stringify({ image, cost, buy })}`)
    }
  })
})

test('SC-74, SC-10, SO-65: se i soldi non bastano, al posto di «Compra» si legge quanto manca, e il prezzo resta in vista', async () => {
  await inTablet(async (page) => {
    // si compra un frigorifero grande: di 2.450 € ne restano 1.200, e un altro uguale non ci sta più
    await box(page, 'Frigorifero a due porte').getByRole('button', { name: 'Compra' }).click()
    await page.mouse.move(650, 260)
    await page.locator('div.absolute').getByText('1.250 €', { exact: true }).waitFor()
    await page.mouse.click(650, 260)
    await button(page, 'Costruisci').click()
    await box(page, 'Frigorifero a due porte').getByText('Ti mancano 50 €').waitFor()
    assert.deepEqual(await lines(box(page, 'Frigorifero a due porte')), ['Frigorifero a due porte', '2 × 1 · fino a 10 prodotti', '1.250 €', 'Ti mancano 50 €'])
    assert.equal(await box(page, 'Frigorifero a una porta').getByRole('button', { name: 'Compra' }).count(), 1)
    // anche nella sua pagina il prezzo c'è e «Compra» no; Invio non lo compra
    await box(page, 'Frigorifero a due porte').getByRole('button').click()
    const foot = tablet(page).locator('footer')
    assert.deepEqual(await lines(foot), ['1.250 €', 'Ti mancano 50 €'])
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    assert.equal(await tablet(page).count(), 1)
  })
})

test('SC-75: cliccando un riquadro si apre la sua pagina, con ciò che serve sapere prima di comprare, e «Compra» in fondo', async () => {
  await inTablet(async (page) => {
    await choose(page, 'Casse')
    // si clicca in un punto qualsiasi del riquadro, non solo sul nome
    const { x, y, width } = await where(box(page, 'Cassa compatta'))
    await page.mouse.click(x + width / 2, y + 40)
    await tablet(page).getByRole('heading', { name: 'Cassa compatta' }).waitFor()
    await tablet(page).getByText(/^Arriva tra/).waitFor()
    const read = (await lines(tablet(page))).slice(-9)
    assert.deepEqual(read, ['Casse', 'Cassa compatta', '1 × 1', 'Qui i clienti pagano: senza una cassa pronta il negozio non apre.', '500 buste', 'Va in sala', 'Arriva tra 30 minuti, poi 30 minuti di montaggio', '600 €, restano 1.850 €', 'Compra'])
    const buy = await where(tablet(page).getByRole('button', { name: 'Compra' })), around = await where(tablet(page))
    assert.ok(around.y + around.height - buy.y - buy.height < 40, 'non è in fondo')
    // si torna alla categoria da cui si veniva
    await tablet(page).getByRole('button', { name: 'Casse' }).last().click()
    assert.deepEqual(await shown(page), ['Cassa compatta'])

    // quanto contiene, con un prodotto che ci va; una cassa invece ha le sue buste (ME-111)
    for (const [category, name, inside] of [['Refrigerazione', 'Frigorifero a due porte', '10 ripiani · Uova 8 l’uno'], ['Magazzino', 'Scaffale industriale piccolo', '2 moduli · Penne 100 l’uno'], ['Scaffali', 'Scaffale a parete piccolo', '1 ripiano · Penne 30']] as const) {
      await choose(page, category)
      await box(page, name).getByRole('button', { name, exact: true }).click()
      await tablet(page).getByText(inside).waitFor()
      await tablet(page).getByRole('button', { name: category }).last().click()
    }
    // e Invio preme «Compra», il pulsante principale
    await choose(page, 'Magazzino')
    await box(page, 'Scaffale industriale piccolo').getByRole('button', { name: 'Scaffale industriale piccolo' }).click()
    await tablet(page).getByText(/^Va nel retro/).waitFor()
    await page.keyboard.press('Enter')
    await tablet(page).waitFor({ state: 'detached' })
    await page.getByText('Scaffale industriale piccolo · 1 × 1').waitFor()
  })
})

test('SC-09: niente filtri in vista: a sinistra le categorie, e in tutto il tablet una casella sola, la ricerca fra gli arredi', async () => {
  await inTablet(async (page) => {
    assert.equal(await tablet(page).locator('input, select, textarea, [role=combobox], [role=checkbox], [role=switch], [role=slider]').count(), 1)
    const search = tablet(page).getByRole('searchbox', { name: 'Cerca un arredo' })
    await choose(page, 'Casse')
    // cercando si guarda fra tutti, da qualunque categoria; accenti e maiuscole non contano
    await search.fill('FRIGO')
    assert.deepEqual(await shown(page), ['Frigorifero a una porta', 'Frigorifero a due porte'])
    // vale anche il nome di una categoria: uno scaffale del retro non dice «magazzino» nel suo
    await search.fill('magazzino')
    assert.deepEqual([(await shown(page)).length, (await shown(page))[0]], [2, 'Scaffale industriale piccolo'])
    await search.fill('xyz')
    await tablet(page).getByText('Non c’è niente con questo nome.').waitFor()
    assert.equal(await boxes(page).count(), 0)
    // scelta una categoria, la ricerca si svuota
    await choose(page, 'Scaffali')
    assert.deepEqual([await search.inputValue(), (await shown(page)).length], ['', 3])
  })
})

test('SC-14: chiuso e riaperto, il tablet è dov’era: la categoria, la ricerca, la pagina di un arredo', async () => {
  await inTablet(async (page) => {
    const again = async (): Promise<void> => {
      await page.keyboard.press('Escape')
      await tablet(page).waitFor({ state: 'detached' })
      await button(page, 'Costruisci').click()
      await tablet(page).waitFor()
    }
    await choose(page, 'Refrigerazione')
    await again()
    await boxes(page).first().waitFor()
    assert.deepEqual(await shown(page), ['Frigorifero a una porta', 'Frigorifero a due porte'])
    await tablet(page).getByRole('searchbox').fill('parete')
    await again()
    await boxes(page).first().waitFor()
    assert.deepEqual([await tablet(page).getByRole('searchbox').inputValue(), await shown(page)], ['parete', ['Scaffale a parete piccolo', 'Scaffale a parete grande']])
    await box(page, 'Scaffale a parete grande').getByRole('button', { name: 'Scaffale a parete grande' }).click()
    await again()
    await tablet(page).getByRole('heading', { name: 'Scaffale a parete grande' }).waitFor()
    // anche dopo una posa lasciata a metà (CO-43)
    await tablet(page).getByRole('button', { name: 'Compra' }).click()
    await page.getByText('Scaffale a parete grande · 2 × 1').waitFor()
    await again()
    await tablet(page).getByRole('heading', { name: 'Scaffale a parete grande' }).waitFor()
  })
})
