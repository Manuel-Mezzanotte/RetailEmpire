// «Costruisci» nel tablet: le categorie, le tessere, la pagina di un arredo, ciò che il tablet ricorda (capitolo 8, SC-70…SC-75).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { FURNITURE, nameOf } from '@/catalog'
import { chosen, redrawn, resize, tabTo, where, whereStill } from './looking'
import { button, inShop, lines } from './shop-page'

const tablet = (page: Page): Locator => page.getByRole('dialog', { name: 'Costruisci' })
const inTablet = (run: (page: Page) => Promise<void>, how = ''): Promise<void> => inShop(async (page) => {
  await page.keyboard.press('1')
  await whereStill(tablet(page))
  await run(page)
}, how)
const boxes = (page: Page): Locator => tablet(page).getByRole('listitem')
const box = (page: Page, name: string): Locator => boxes(page).filter({ has: page.getByText(name, { exact: true }) })
/** I nomi delle tessere, nell'ordine in cui si leggono: anche di quelle che si vedono solo scorrendo. */
/** I nomi delle tessere. Sull'immagine, prima del nome, può esserci quanti pezzi tiene. */
const shown = async (page: Page): Promise<string[]> => Promise.all((await boxes(page).all()).map(async (one) => (await lines(one)).filter((line) => !/^fino a .* pezzi$/.test(line))[0]))
const categories = (page: Page): Locator => tablet(page).getByRole('navigation', { name: 'Categorie' })
const choose = (page: Page, category: string): Promise<void> => categories(page).getByRole('button', { name: category, exact: true }).click()
const buy = (page: Page, name: string): Locator => box(page, name).getByRole('button', { name: 'Compra' })
const openItem = (page: Page, name: string): Promise<void> => box(page, name).getByRole('button', { name, exact: true }).click()
/** Ciò che scorre nel catalogo: fin dove è arrivato, quanto si vede, quanto è lungo. */
const scrolled = (page: Page): Promise<{ top: number; seen: number; long: number }> => boxes(page).first().evaluate((node) => {
  const { scrollTop, clientHeight, scrollHeight } = node.closest('.scrolls') as HTMLElement
  return { top: Math.round(scrollTop), seen: clientHeight, long: scrollHeight }
})

const EACH: Readonly<Record<string, readonly string[]>> = {
  Scaffali: ['Scaffale a parete piccolo', 'Scaffale a parete grande', 'Gondola doppia piccola'],
  Frigoriferi: ['Frigorifero a una porta', 'Frigorifero a due porte'],
  Casse: ['Cassa compatta'],
  Magazzino: ['Scaffale industriale piccolo', 'Scaffale refrigerato'],
}

test('SC-70, SC-71, AS-134, SC-E8: a sinistra la busta del gioco e le sezioni, in alto le categorie, il saldo, l’ora, la pausa e la ✕; le due barre restano dietro, sfocate, e non si usano', async () => {
  await inTablet(async (page) => {
    const head = tablet(page).locator('header').first(), rail = tablet(page).getByRole('navigation').first()
    const across = await Promise.all([rail, categories(page), head.getByText('2.450,00 €'), head.getByText('Mercoledì 10:00'), head.getByRole('button', { name: 'Fai ripartire' }), head.getByRole('button', { name: 'Chiudi' })].map(where))
    across.slice(1).forEach(({ x }, at) => assert.ok(x >= across[at].x + across[at].width, `${at + 2}ª voce fuori posto: ${JSON.stringify(across)}`))
    // la busta sta sopra le sezioni, che sono una sotto l'altra; ognuna ha un'icona e il nome
    const logo = tablet(page).locator('[class*="/logo/bag.webp"]'), down = await Promise.all([logo, ...await rail.getByRole('button').all()].map(where))
    assert.match(await logo.evaluate((node) => getComputedStyle(node).backgroundImage), /\/logo\/bag\.webp/)
    down.slice(1).forEach(({ y }, at) => assert.ok(y >= down[at].y + down[at].height, JSON.stringify(down)))
    assert.deepEqual(await rail.getByRole('button').allInnerTexts(), ['Costruisci', 'Prodotti', 'Finanze'])
    assert.equal(await rail.locator('svg:visible').count(), 3)
    assert.equal(await rail.locator('[aria-current]').innerText(), 'Costruisci')
    const behind = page.locator('header').first().locator('xpath=ancestor::*[@inert]')
    assert.equal(await behind.count(), 1)
    assert.match(await behind.evaluate((node) => getComputedStyle(node).filter), /^blur\(\d/)
    // un clic sul negozio che si intravede dietro non preme niente: chiude il tablet, come ogni clic fuori
    await page.mouse.click(4, 716)
    await tablet(page).waitFor({ state: 'detached' })
    assert.equal(await button(page, 'Fai ripartire').count(), 1)
  })
})

test('SC-73, SC-E8: le categorie con dentro qualcosa, e ognuna mostra le sue tessere; «Tutto» le ha tutte, anche i pezzi di muro e «Dipingi»', async () => {
  await inTablet(async (page) => {
    assert.deepEqual(await categories(page).getByRole('button').allInnerTexts(), ['Tutto', ...Object.keys(EACH), 'Strutture'])
    const all = await shown(page), furniture = Object.values(EACH).flat()
    assert.equal(furniture.length, 8)
    assert.deepEqual(all.slice(0, 8).sort(), furniture.toSorted())
    for (const [category, wanted] of Object.entries(EACH)) {
      await choose(page, category)
      assert.deepEqual([await shown(page), await categories(page).locator('[aria-current]').innerText()], [wanted, category])
    }
    await choose(page, 'Strutture')
    assert.deepEqual(await shown(page), all.slice(8), 'i pezzi di muro sono gli stessi di «Tutto», dopo gli arredi')
    assert.equal(all.at(-1), 'Pareti e pavimenti')
  })
})

test('SC-72, SC-09: gli arredi si scorrono, con la rotella e con i tasti; niente frecce, niente «1 / 2», niente filtri, e l’ultima fila si vede tagliata', async () => {
  // l'elenco come sarà alla fine: tutto il catalogo, dal codice 001
  const all = FURNITURE.toSorted((a, b) => Number(a.code) - Number(b.code)).map(({ id }) => nameOf(id).it)
  await inTablet(async (page) => {
    assert.deepEqual((await shown(page)).slice(0, all.length), all)
    assert.deepEqual([await tablet(page).getByText(/^\d+ \/ \d+$/).count(), await tablet(page).getByRole('button', { name: /Pagina/ }).count()], [0, 0])
    assert.equal(await tablet(page).locator('input, select, textarea, [role=combobox], [role=checkbox], [role=switch], [role=slider]').count(), 0)
    // si capisce che continua: una tessera comincia dentro ciò che si vede e finisce fuori
    for (const size of [{ width: 1152, height: 620 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
      await resize(page, size)
      const cut = await boxes(page).first().evaluate((node) => {
        const end = (node.closest('.scrolls') as HTMLElement).getBoundingClientRect().bottom
        return [...(node.parentElement?.children ?? [])].filter((one) => one.getBoundingClientRect().top < end - 10 && one.getBoundingClientRect().bottom > end + 1).length
      })
      assert.equal(cut, 4, `a ${size.width} × ${size.height} nessuna fila è tagliata`)
    }
    const head = await where(categories(page))
    await box(page, 'Scaffale a parete piccolo').hover()
    await page.mouse.wheel(0, 900)
    await page.waitForFunction(() => (document.querySelector('[role=dialog] .scrolls')?.scrollTop ?? 0) >= 900)
    assert.deepEqual(await where(categories(page)), head, 'la testata si è mossa')
    // Pag giù e Pag su, dovunque sia la tastiera (SC-166)
    const { top } = await scrolled(page)
    await page.keyboard.press('PageDown')
    await redrawn(page)
    const down = await scrolled(page)
    assert.ok(down.top > top + down.seen / 2, JSON.stringify({ top, down }))
    await page.keyboard.press('PageUp')
    await redrawn(page)
    assert.equal((await scrolled(page)).top, top)
  }, 'show=later')
})

test('SC-170, SC-E6: quante tessere per fila in «Costruisci»', async () => {
  await inTablet(async (page) => {
    for (const [width, height, across] of [[1152, 620, 4], [1280, 720, 4], [1440, 900, 4], [1920, 1080, 6]] as const) {
      await resize(page, { width, height })
      const all = await Promise.all((await boxes(page).all()).slice(0, 8).map(where))
      assert.equal(all.filter(({ y }) => y === all[0].y).length, across, `a ${width} × ${height}`)
    }
  })
})

test('SC-74: in una tessera si leggono immagine, quanti pezzi al massimo, nome, misure, quanti prodotti tiene e, sulla stessa riga, prezzo e «Compra»', async () => {
  await inTablet(async (page) => {
    const wanted: Readonly<Record<string, readonly [most: string | null, about: string, price: string]>> = {
      'Scaffale a parete piccolo': ['fino a 37 pezzi', '1 × 1, un prodotto', '150 €'], 'Scaffale a parete grande': ['fino a 100 pezzi', '2 × 1, un prodotto', '380 €'], 'Gondola doppia piccola': ['fino a 86 pezzi', '2 × 1, fino a 2 prodotti', '350 €'],
      'Frigorifero a una porta': ['fino a 125 pezzi', '1 × 1, fino a 5 prodotti', '1.000 €'], 'Frigorifero a due porte': ['fino a 250 pezzi', '2 × 1, fino a 10 prodotti', '1.250 €'], 'Cassa compatta': [null, 'una fila', '600 €'],
      'Scaffale industriale piccolo': ['fino a 250 pezzi', '1 × 1, fino a 2 prodotti', '260 €'], 'Scaffale refrigerato': ['fino a 500 pezzi', '2 × 1, fino a 2 prodotti', '900 €'],
    }
    for (const [name, [most, about, price]] of Object.entries(wanted)) {
      const one = box(page, name)
      assert.deepEqual(await lines(one), [...(most ? [most] : []), name, about, price, 'Compra'])
      const picture = one.locator('[data-picture]')
      await picture.locator('[style*="url("]').waitFor({ state: 'attached' })
      const [around, image, cost, key] = await Promise.all([one, picture, one.getByText(price, { exact: true }), buy(page, name)].map(where))
      assert.ok(image.y < around.y + 20 && Math.abs(cost.y + cost.height / 2 - key.y - key.height / 2) < 5 && key.x > cost.x + cost.width, `${name}: ${JSON.stringify({ image, cost, key })}`)
    }
  })
})

test('SC-74, SC-10, SO-65: se i soldi non bastano, al posto di «Compra» si legge quanto manca, e il prezzo resta in vista, in grigio', async () => {
  await inTablet(async (page) => {
    const big = 'Frigorifero a due porte', price = box(page, big).getByText('1.250 €', { exact: true }), black = await price.evaluate((node) => getComputedStyle(node).color)
    // si compra un frigorifero grande: di 2.450 € ne restano 1.200, e un altro uguale non ci sta più
    await buy(page, big).click()
    await page.mouse.move(650, 260)
    await page.locator('div.absolute').getByText('1.250 €', { exact: true }).waitFor()
    await page.mouse.click(650, 260)
    await button(page, 'Costruisci').click()
    await box(page, big).getByText('ti mancano').waitFor()
    assert.deepEqual(await lines(box(page, big)), ['fino a 250 pezzi', big, '2 × 1, fino a 10 prodotti', '1.250 €', 'ti mancano', '50 €'])
    assert.notEqual(await price.evaluate((node) => getComputedStyle(node).color), black)
    assert.equal(await buy(page, 'Frigorifero a una porta').count(), 1)
    // anche nella sua pagina il prezzo c'è e «Compra» no; Invio non lo compra
    await openItem(page, big)
    await tablet(page).getByRole('heading', { name: big }).waitFor()
    await tablet(page).getByText('ti mancano').waitFor()
    assert.deepEqual((await lines(tablet(page))).slice(-3), ['1.250 €', 'ti mancano', '50 €'])
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    assert.equal(await tablet(page).count(), 1)
  })
})

test('SC-75, SC-222: cliccando una tessera si apre la pagina dell’arredo, con ciò che serve sapere prima di comprare, e «Compra» in fondo', async () => {
  await inTablet(async (page) => {
    await choose(page, 'Casse')
    // si clicca in un punto qualsiasi della tessera, non solo sul nome
    const { x, y, width } = await where(box(page, 'Cassa compatta'))
    await page.mouse.click(x + width / 2, y + 40)
    await tablet(page).getByRole('heading', { name: 'Cassa compatta' }).waitFor()
    await tablet(page).getByText(/^Arriva tra/).waitFor()
    assert.deepEqual((await lines(tablet(page))).slice(-9), [
      'Cassa compatta', '1 × 1', 'Qui i clienti pagano: senza una cassa pronta il negozio non apre.', '500 buste', 'Va in sala', 'Arriva tra 30 minuti, poi 30 minuti di montaggio', '600 €', 'Dopo restano 1.850 €', 'Compra',
    ])
    const key = await where(tablet(page).getByRole('button', { name: 'Compra' })), around = await where(tablet(page))
    assert.ok(around.y + around.height - key.y - key.height < 60, 'non è in fondo')
    // si torna alla categoria da cui si veniva
    await button(page, 'Indietro: Casse').click()
    assert.deepEqual(await shown(page), EACH.Casse)

    // quanto contiene, con un prodotto che ci va; una cassa invece ha le sue buste (ME-111)
    for (const [category, name, inside, goes] of [
      ['Frigoriferi', 'Frigorifero a due porte', '10 ripiani · Uova 8 l’uno', 'Va in sala'], ['Magazzino', 'Scaffale industriale piccolo', '2 moduli · Penne 100 l’uno', 'Va nel retro, al piano terra'], ['Scaffali', 'Scaffale a parete piccolo', '1 ripiano · Penne 30', 'Va in sala'],
    ] as const) {
      await choose(page, category)
      await openItem(page, name)
      await tablet(page).getByText(inside, { exact: true }).waitFor()
      await tablet(page).getByText(goes, { exact: true }).waitFor()
      await button(page, `Indietro: ${category}`).click()
    }
    // e Invio preme «Compra», il pulsante principale
    await choose(page, 'Magazzino')
    await openItem(page, 'Scaffale industriale piccolo')
    await tablet(page).getByText(/^Va nel retro/).waitFor()
    await page.keyboard.press('Enter')
    await tablet(page).waitFor({ state: 'detached' })
    await page.getByText('Scaffale industriale piccolo · 1 × 1').waitFor()
  })
})

test('SC-14: chiuso e riaperto, il tablet è dov’era: la categoria, il punto dell’elenco, la pagina di un arredo', async () => {
  await inTablet(async (page) => {
    const again = async (): Promise<void> => {
      await page.keyboard.press('Escape')
      await tablet(page).waitFor({ state: 'detached' })
      await button(page, 'Costruisci').click()
      await whereStill(tablet(page))
    }
    await choose(page, 'Frigoriferi')
    await again()
    await boxes(page).first().waitFor()
    assert.deepEqual(await shown(page), EACH.Frigoriferi)
    await choose(page, 'Tutto')
    await box(page, 'Scaffale a parete piccolo').hover()
    await page.mouse.wheel(0, 260)
    await page.waitForFunction(() => document.querySelector('[role=dialog] .scrolls')?.scrollTop === 260)
    await again()
    await boxes(page).first().waitFor()
    assert.equal((await scrolled(page)).top, 260)
    // dalla pagina di un arredo si torna nello stesso punto (SC-04)
    await buy(page, 'Scaffale refrigerato').hover()
    const { top } = await scrolled(page)
    await openItem(page, 'Scaffale refrigerato')
    await tablet(page).getByRole('heading', { name: 'Scaffale refrigerato' }).waitFor()
    await button(page, 'Indietro: Tutto').click()
    await boxes(page).first().waitFor()
    assert.equal((await scrolled(page)).top, top)
    await openItem(page, 'Scaffale refrigerato')
    await again()
    await tablet(page).getByRole('heading', { name: 'Scaffale refrigerato' }).waitFor()
    // anche dopo una posa lasciata a metà (CO-43)
    await tablet(page).getByRole('button', { name: 'Compra' }).click()
    await page.getByText('Scaffale refrigerato · 2 × 1').waitFor()
    await again()
    await tablet(page).getByRole('heading', { name: 'Scaffale refrigerato' }).waitFor()
  })
})

test('SC-04, SC-167: chi torna da un arredo con la tastiera si ritrova su quell’arredo, e non all’inizio dell’elenco; dopo un clic non resta scelto niente', async () => {
  await inTablet(async (page) => {
    const name = 'Scaffale refrigerato', title = tablet(page).getByRole('heading', { name }), back = button(page, 'Indietro: Tutto')
    await boxes(page).first().waitFor()
    await tabTo(page, name, 60)
    const { top } = await scrolled(page)
    // due volte: da lì si riapre subito
    for (let times = 0; times < 2; times++) {
      await page.keyboard.press('Enter')
      await title.waitFor()
      await tabTo(page, 'Indietro: Tutto')
      await page.keyboard.press('Enter')
      await title.waitFor({ state: 'detached' })
      assert.deepEqual([await chosen(page), (await scrolled(page)).top], [name, top])
    }
    // aperto con la tastiera e chiuso con il mouse: Spazio è di nuovo la pausa
    await page.keyboard.press('Enter')
    await title.waitFor()
    await back.click()
    await title.waitFor({ state: 'detached' })
    assert.equal(await chosen(page), 'niente')
    // e il contrario: conta come si torna
    await openItem(page, name)
    await title.waitFor()
    await tabTo(page, 'Indietro: Tutto')
    await page.keyboard.press('Enter')
    await title.waitFor({ state: 'detached' })
    assert.equal(await chosen(page), name)
  })
})
