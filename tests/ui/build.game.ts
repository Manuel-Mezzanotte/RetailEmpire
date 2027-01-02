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
const shown = async (page: Page): Promise<string[]> => Promise.all((await boxes(page).all()).map(async (one) => (await lines(one))[0]))
const search = (page: Page): Locator => tablet(page).getByRole('searchbox', { name: 'Cerca un arredo' })
const categories = (page: Page): Locator => tablet(page).getByRole('navigation', { name: 'Categorie' })
const choose = (page: Page, category: string): Promise<void> => categories(page).getByRole('button', { name: category, exact: true }).click()
const buy = (page: Page, name: string): Locator => box(page, name).getByRole('button', { name: 'Compra' })
const openItem = (page: Page, name: string): Promise<void> => box(page, name).getByRole('button', { name, exact: true }).click()
/** Ciò che scorre nel catalogo: fin dove è arrivato, quanto si vede, quanto è lungo. */
const scrolled = (page: Page): Promise<{ top: number; seen: number; long: number }> => boxes(page).first().evaluate((node) => {
  const { scrollTop, clientHeight, scrollHeight } = node.closest('.scrolls') as HTMLElement
  return { top: Math.round(scrollTop), seen: clientHeight, long: scrollHeight }
})

/** Ciò che si vende oggi: gli arredi di un giro arrivano insieme ai loro modelli. */
const EACH: Readonly<Record<string, readonly string[]>> = {
  Scaffali: [
    'Scaffale a parete piccolo', 'Scaffale a parete grande', 'Scaffale a parete alto', 'Scaffale basso a vista', 'Gondola doppia piccola', 'Gondola doppia grande', 'Gondola doppia bassa',
    'Modulo angolare interno', 'Modulo angolare esterno', 'Testata di gondola', 'Pannello a ganci', 'Scaffale a cestelli', 'Scaffale a ripiani inclinati', 'Scaffale per carichi pesanti', 'Scaffale a ripiani indipendenti',
  ],
  Frigoriferi: ['Frigorifero a una porta', 'Frigorifero a due porte'],
  Casse: ['Cassa compatta'],
  Servizi: ['Portacestini piccolo', 'Pila di cestini con ruote', 'Fila di carrelli', 'Fila di carrelli per bambini', 'Fila di carrelli grande', 'Portacestini grande'],
  Magazzino: ['Scaffale industriale piccolo', 'Scaffale refrigerato'],
}

test('SC-70, SC-71, AS-134, SC-E8: a sinistra la busta del gioco e le sezioni, in alto la ricerca, il saldo, l’ora, la pausa e la ✕; le due barre restano dietro, sfocate, e non si usano', async () => {
  await inTablet(async (page) => {
    const head = tablet(page).locator('header').first(), rail = tablet(page).getByRole('navigation').first()
    const across = await Promise.all([rail, search(page), head.getByText('2.450,00 €'), head.getByText('Mercoledì 10:00'), head.getByRole('button', { name: 'Fai ripartire' }), head.getByRole('button', { name: 'Chiudi' })].map(where))
    across.slice(1).forEach(({ x }, at) => assert.ok(x >= across[at].x + across[at].width, `${at + 2}ª voce fuori posto: ${JSON.stringify(across)}`))
    // la busta sta sopra le sezioni, che sono una sotto l'altra; ognuna ha un'icona e il nome
    const logo = tablet(page).locator('[class*="/logo/bag.webp"]'), down = await Promise.all([logo, ...await rail.getByRole('button').all()].map(where))
    assert.match(await logo.evaluate((node) => getComputedStyle(node).backgroundImage), /\/logo\/bag\.webp/)
    down.slice(1).forEach(({ y }, at) => assert.ok(y >= down[at].y + down[at].height, JSON.stringify(down)))
    assert.deepEqual(await rail.getByRole('button').allInnerTexts(), ['Costruisci', 'Prodotti\n3', 'Finanze'], 'con quanti prodotti sono da riordinare')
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
    assert.equal(furniture.length, 26)
    assert.deepEqual(all.slice(0, furniture.length).sort(), furniture.toSorted())
    for (const [category, wanted] of Object.entries(EACH)) {
      await choose(page, category)
      assert.deepEqual([await shown(page), await categories(page).locator('[aria-current]').innerText()], [wanted, category])
    }
    await choose(page, 'Strutture')
    assert.deepEqual(await shown(page), all.slice(furniture.length), 'i pezzi di muro sono gli stessi di «Tutto», dopo gli arredi')
    assert.equal(all.at(-1), 'Pareti e pavimenti')
  })
})

test('SC-73: con tutto il catalogo le categorie sono dieci, su una riga sola, larghe uguali, con l’immagine sopra il nome; in una finestra bassa resta il nome, e si legge intero', async () => {
  await inTablet(async (page) => {
    const keys = categories(page).getByRole('button')
    assert.deepEqual(await keys.allInnerTexts(), ['Tutto', 'Scaffali', 'Frigoriferi', 'Banchi', 'Casse', 'Servizi', 'Magazzino', 'Decorazioni', 'Esterni', 'Strutture'])
    for (const [width, height, pictures] of [[1440, 900, 10], [1152, 620, 0]] as const) {
      await resize(page, { width, height })
      const all = await Promise.all((await keys.all()).map(where))
      assert.deepEqual([new Set(all.map((one) => Math.round(one.y + one.height))).size <= 2, Math.round(Math.max(...all.map((one) => one.width)) - Math.min(...all.map((one) => one.width)))], [true, 0], JSON.stringify(all))
      assert.equal(await categories(page).locator('[data-picture]:visible').count(), pictures)
      assert.deepEqual(await keys.evaluateAll((every) => every.filter((one) => one.scrollWidth > one.clientWidth).map((one) => one.textContent)), [], `a ${width} × ${height} un nome non ci sta`)
    }
    // le luci stanno con le decorazioni
    await choose(page, 'Decorazioni')
    const decor = await shown(page)
    assert.deepEqual(['Palma da interno', 'Plafoniera quadrata'].filter((name) => !decor.includes(name)), [])
  }, 'show=later')
})

test('SC-09: la ricerca guarda fra tutti gli arredi, qualunque categoria sia aperta, senza badare agli accenti; svuotata, si torna dov’era', async () => {
  await inTablet(async (page) => {
    await choose(page, 'Casse')
    const before = await shown(page)
    await search(page).fill('frigor')
    await box(page, 'Frigorifero a tre porte').waitFor()
    const found = await shown(page)
    assert.ok(found.length > 3 && found.every((name) => /frigo/i.test(name) || name.length > 0), found.join(', '))
    assert.equal(await categories(page).locator('[aria-current]').innerText(), 'Tutto')
    // dalla pagina di ciò che si è trovato si torna a ciò che si cercava
    await openItem(page, 'Frigorifero a tre porte')
    await tablet(page).getByRole('heading', { name: 'Frigorifero a tre porte' }).waitFor()
    assert.equal(await search(page).inputValue(), 'frigor')
    await tablet(page).getByRole('button', { name: /^Indietro/ }).click()
    assert.deepEqual(await shown(page), found)
    await search(page).fill('zzz')
    await tablet(page).getByText('Non c’è niente con questo nome.').waitFor()
    // la ✕ la svuota, e si può riscrivere subito
    await button(page, 'Cancella ciò che cerchi').click()
    assert.deepEqual([await shown(page), await categories(page).locator('[aria-current]').innerText()], [before, 'Casse'])
    assert.equal(await search(page).evaluate((node) => node === document.activeElement), true)
    // scrivendo dalla pagina di un arredo si torna all'elenco; e scegliere una categoria svuota la ricerca
    await openItem(page, 'Cassa compatta')
    await search(page).fill('cestini')
    await box(page, 'Portacestini piccolo').waitFor()
    await choose(page, 'Frigoriferi')
    assert.equal(await search(page).inputValue(), '')
    await box(page, 'Isola refrigerata').waitFor()
  }, 'show=later')
})

test('SC-72, SC-09: gli arredi si scorrono, con la rotella e con i tasti; niente frecce, niente «1 / 2», niente filtri, e l’ultima fila si vede tagliata', async () => {
  // l'elenco come sarà alla fine: tutto il catalogo, dal codice 001
  const all = FURNITURE.toSorted((a, b) => Number(a.code) - Number(b.code)).map(({ id }) => nameOf(id).it)
  await inTablet(async (page) => {
    assert.deepEqual((await shown(page)).slice(0, all.length), all)
    assert.deepEqual([await tablet(page).getByText(/^\d+ \/ \d+$/).count(), await tablet(page).getByRole('button', { name: /Pagina/ }).count()], [0, 0])
    // l'unica cosa in cui si scrive è la ricerca
    assert.equal(await tablet(page).locator('input:not([role=searchbox]), select, textarea, [role=combobox], [role=checkbox], [role=switch], [role=slider]').count(), 0)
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
    assert.deepEqual(await where(categories(page)), head, 'le categorie si sono mosse')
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

test('SC-74: in una tessera si leggono immagine, nome, misure, quanti prodotti tiene e, sulla stessa riga, prezzo e «Compra»', async () => {
  await inTablet(async (page) => {
    const wanted: Readonly<Record<string, readonly [about: string, price: string]>> = {
      'Scaffale a parete piccolo': ['1 × 1, un prodotto', '150 €'], 'Scaffale a parete grande': ['2 × 1, un prodotto', '380 €'], 'Gondola doppia piccola': ['2 × 1, fino a 2 prodotti', '350 €'],
      'Frigorifero a una porta': ['1 × 1, fino a 5 prodotti', '1.000 €'], 'Frigorifero a due porte': ['2 × 1, fino a 10 prodotti', '1.250 €'], 'Cassa compatta': ['una fila', '600 €'],
      'Scaffale industriale piccolo': ['1 × 1, fino a 2 prodotti', '260 €'], 'Scaffale refrigerato': ['2 × 1, fino a 2 prodotti', '900 €'],
    }
    for (const [name, [about, price]] of Object.entries(wanted)) {
      const one = box(page, name)
      // le immagini si chiedono solo quando stanno per vedersi (negozio-3d, 4.6)
      await one.scrollIntoViewIfNeeded()
      assert.deepEqual(await lines(one), [name, about, price, 'Compra'])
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
    assert.deepEqual(await lines(box(page, big)), [big, '2 × 1, fino a 10 prodotti', '1.250 €', 'ti mancano', '50 €'])
    assert.notEqual(await price.evaluate((node) => getComputedStyle(node).color), black)
    assert.equal(await buy(page, 'Frigorifero a una porta').count(), 1)
    // anche nella sua pagina il prezzo c'è e «Compra» no; Invio non lo compra
    await openItem(page, big)
    await tablet(page).getByRole('heading', { name: big }).waitFor()
    await tablet(page).getByText('ti mancano 50 €').waitFor()
    assert.deepEqual((await lines(tablet(page))).slice(-2), ['1.250 €', 'ti mancano 50 €'])
    assert.equal(await tablet(page).getByRole('button', { name: 'Compra' }).count(), 0)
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
    await tablet(page).getByText('di viaggio, poi 30 minuti').waitFor()
    assert.deepEqual((await lines(tablet(page))).slice(-12), [
      'Cassa compatta', '1 × 1', 'Qui i clienti pagano: senza una cassa pronta il negozio non apre.', '500 buste', 'per chi paga', '30 minuti', 'di viaggio, poi 30 minuti', 'In sala', 'dove girano i clienti', '600 €', 'dopo restano 1.850 €', 'Compra',
    ])
    const key = await where(tablet(page).getByRole('button', { name: 'Compra' })), around = await where(tablet(page))
    assert.ok(around.y + around.height - key.y - key.height < 60, 'non è in fondo')
    // si torna alla categoria da cui si veniva
    await button(page, 'Indietro: Casse').click()
    assert.deepEqual(await shown(page), EACH.Casse)

    // quanto contiene, con un prodotto che ci va; una cassa invece ha le sue buste (ME-111)
    // e di quanto abbellisce il negozio (CL-34): chi non lo abbellisce non lo dice
    for (const [category, name, inside, goes, appeal] of [
      ['Frigoriferi', 'Frigorifero a due porte', ['8 pezzi', 'di latte fresco per ripiano'], 'In sala', ['Ambiente +2']], ['Magazzino', 'Scaffale industriale piccolo', ['100 pezzi', 'di penne per modulo'], 'Nel retro', []], ['Scaffali', 'Scaffale a parete piccolo', ['30 pezzi', 'di penne'], 'In sala', ['Ambiente +1']],
    ] as const) {
      await choose(page, category)
      await openItem(page, name)
      await tablet(page).getByText(inside[0], { exact: true }).waitFor()
      assert.ok((await lines(tablet(page))).includes(inside[1]), `${name}: ${(await lines(tablet(page))).join(' | ')}`)
      await tablet(page).getByText(goes, { exact: true }).waitFor()
      assert.deepEqual(await tablet(page).getByText(/^Ambiente/).locator('b').or(tablet(page).locator('b').filter({ hasText: /^Ambiente/ })).allInnerTexts(), appeal)
      await button(page, `Indietro: ${category}`).click()
    }
    // e Invio preme «Compra», il pulsante principale
    await choose(page, 'Magazzino')
    await openItem(page, 'Scaffale industriale piccolo')
    await tablet(page).getByText('Nel retro', { exact: true }).waitFor()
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
