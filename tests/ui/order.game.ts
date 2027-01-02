// «Ordina» nel tablet: i prodotti in tessere, il carrello, il pagamento (capitolo 8, SC-77, SC-78, SC-201).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { chosen, redrawn, resize, tabTo, where, whereStill } from './looking'
import { add, choose, departments, inCart, inOrder, names, pages, pay, receipt, review, sent, tablet, tile, tiles } from './products-page'
import { balance, button, lines } from './shop-page'

const DISPENSA = ['Spaghetti', 'Penne', 'Riso', 'Farina', 'Zucchero', 'Sale', 'Olio d’oliva', 'Aceto', 'Polenta', 'Couscous']
const CONSERVE = ['Passata', 'Pelati', 'Tonno', 'Ceci', 'Fagioli', 'Piselli', 'Mais', 'Pesto', 'Ketchup', 'Maionese']
const COLAZIONE = ['Caffè', 'Tè', 'Cacao', 'Cereali', 'Muesli', 'Biscotti', 'Fette biscottate', 'Miele', 'Confettura', 'Crema di nocciole']
const SNACK = ['Patatine', 'Cracker', 'Grissini', 'Taralli', 'Popcorn', 'Arachidi', 'Cioccolato', 'Caramelle', 'Barrette', 'Gomme da masticare']
const BEVANDE = ['Acqua naturale', 'Acqua frizzante', 'Cola', 'Aranciata', 'Limonata', 'Tè freddo', 'Succo di mela', 'Succo di pera', 'Gassosa', 'Bevanda energetica', 'Birra', 'Vino rosso', 'Vino bianco', 'Spumante']
const BANCO = ['Latte fresco', 'Latte senza lattosio', 'Yogurt', 'Burro', 'Panna', 'Mozzarella', 'Ricotta', 'Uova', 'Budino', 'Pasta fresca']
/** Ciò che si vende oggi, reparto dopo reparto: quelli di un giro arrivano insieme alle loro confezioni. */
const SOLD = [...DISPENSA, ...CONSERVE, ...COLAZIONE, ...SNACK, ...BEVANDE, ...BANCO]
const WINDOWS = [{ width: 1152, height: 620 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]

/** La riga del carrello, in fondo a «Ordina». */
const cartBar = (page: Page): Locator => tablet(page).getByText(/^Il carrello è vuoto\.$|^trasporto compreso$/).locator('xpath=ancestor-or-self::*[contains(@class, "tile")]')
const inBar = (page: Page, said: string): Promise<void> => cartBar(page).getByText(said, { exact: true }).waitFor()
/** Il reparto acceso, e a quanti punti dalla cima di ciò che scorre comincia un reparto. */
const lit = (page: Page): Locator => departments(page).locator('[aria-current]')
const fromTop = (thing: Locator): Promise<number> => thing.evaluate((node) => Math.round(node.getBoundingClientRect().top - (node.closest('.scrolls')?.getBoundingClientRect().top ?? NaN)))
/** Ciò che si legge nel riquadro degli avvisi, fra lo scontrino e «Paga» (SC-201). */
const warnings = async (page: Page): Promise<string[]> => Promise.all((await tablet(page).getByText(/^Manca |: (manca|senza)|non bastano per/).all()).map((one) => one.innerText().then((text) => text.replaceAll('\u00a0', ' '))))
const smaller = (page: Page): Locator => tablet(page).getByRole('listitem').filter({ hasText: /^\d+ × / })

test('SC-77: un catalogo solo con dentro ogni reparto, e in fondo i materiali; una tessera dice i pezzi del collo, quanti ne hai già, quanti stanno arrivando e quanto costa il collo intero', async () => {
  await inOrder(async (page) => {
    // degli ordini già inviati quanti sono si legge prima di aprirli
    assert.deepEqual([await lines(departments(page)), await lines(sent(page))], [['Dispensa', 'Conserve e salse', 'Colazione', 'Snack e dolci', 'Bevande', 'Banco frigo', 'Materiali'], ['Ordini inviati', '1']])
    assert.deepEqual(await names(page), [...SOLD, 'Buste di carta'])
    // gli stessi numeri del disegno di SC-77: il costo è quello del collo intero, e i pezzi in viaggio sono accanto a un camioncino
    const wanted = {
      Spaghetti: ['Spaghetti', '20,00 €', '20 pezzi, ne hai 12', ', Da riordinare', 'Aggiungi'], Penne: ['Penne', '12,00 €', '24 pezzi, ne hai 0', 'Aggiungi'],
      Riso: ['Riso', '20,00 €', '10 pezzi, ne hai 4', 'in viaggio', '10', 'Aggiungi'], Farina: ['Farina', '6,60 €', '12 pezzi, ne hai 0', 'Aggiungi'],
      'Buste di carta': ['Buste di carta', '5,00 €', '100 pezzi, ne hai 0', 'Aggiungi'],
    }, drawn = new Set<string | null>()
    for (const [name, all] of Object.entries(wanted)) {
      assert.deepEqual(await lines(tile(page, name)), all)
      // le immagini si chiedono solo quando stanno per vedersi (negozio-3d, 4.6)
      await tile(page, name).scrollIntoViewIfNeeded()
      drawn.add(await tile(page, name).locator('[data-picture] [style*="url("]').first().getAttribute('style'))
    }
    assert.equal(drawn.size, 5, 'ogni prodotto ha la sua immagine')
    // la parola «collo» nel catalogo non c'è
    assert.doesNotMatch((await tablet(page).innerText()).replace(/\s+/g, ' '), /coll[oi]/)
  }, 'show=full')
})

test('SC-77: il tasto di un reparto porta lì, e scorrendo si accende quello che si sta guardando', async () => {
  await inOrder(async (page) => {
    const title = (name: string): Locator => tablet(page).getByRole('listitem').getByText(name, { exact: true }).or(tablet(page).getByRole('listitem').filter({ hasText: new RegExp(`^${name}$`) })).first()
    assert.equal(await lit(page).innerText(), 'Dispensa')
    await choose(page, 'Banco frigo')
    await lit(page).getByText('Banco frigo').waitFor()
    assert.ok(Math.abs(await fromTop(title('Banco frigo'))) < 20, `«Banco frigo» comincia a ${await fromTop(title('Banco frigo'))}`)
    // l'ultimo è corto e non arriva in cima: si vede, ed è acceso lui
    await choose(page, 'Materiali')
    await lit(page).getByText('Materiali').waitFor()
    await redrawn(page)
    assert.equal(await lit(page).innerText(), 'Materiali')
    const box = await where(tile(page, 'Buste di carta')), bar = await where(cartBar(page))
    assert.ok(box.y + box.height <= bar.y + 1, 'le buste restano sotto la riga del carrello')
    // con la rotella, fino in cima e poi di nuovo giù: si accende il reparto che si guarda
    await tile(page, 'Buste di carta').hover()
    await page.mouse.wheel(0, -20_000)
    await lit(page).getByText('Dispensa').waitFor()
    await page.mouse.wheel(0, 20_000)
    await lit(page).getByText('Materiali').waitFor()
  })
})

test('SC-77: con tutto il catalogo i reparti stanno su una riga sola, ognuno con la sua immagine, e si leggono interi; il titolo di quello che si guarda e la ricerca restano in cima', async () => {
  await inOrder(async (page) => {
    for (const { width, height } of WINDOWS) {
      await resize(page, { width, height })
      const keys = departments(page).getByRole('button'), all = await Promise.all((await keys.all()).map(where))
      assert.ok(Math.max(...all.map(({ y }) => y)) - Math.min(...all.map(({ y }) => y)) < 8, JSON.stringify(all))
      assert.deepEqual(await keys.evaluateAll((every) => every.filter((one) => one.scrollWidth > one.clientWidth).map((one) => one.textContent)), [], `a ${width} × ${height} un nome non ci sta`)
    }
    const search = tablet(page).getByRole('searchbox'), title = tablet(page).getByRole('listitem').filter({ hasText: /^Dispensa$/ }), before = await Promise.all([search, title].map(where))
    await tile(page, 'Farina').hover()
    await page.mouse.wheel(0, 120)
    await page.waitForFunction(() => document.querySelector('[role=dialog] .scrolls')?.scrollTop === 120)
    assert.deepEqual(await Promise.all([search, title].map(where)), before)
    // i titoli di due reparti non si leggono mai uno sopra l'altro: né andandoci con il tasto, né scorrendo da uno all'altro
    await choose(page, 'Banco frigo')
    for (let more = 0; more < 12; more++) {
      const tops = await tablet(page).locator('.catalog-title').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top).toSorted((a, b) => a - b))
      assert.ok(tops.every((top, at) => at === 0 || top - tops[at - 1] >= 40), `${more}: ${tops.map(Math.round).join(' ')}`)
      await tablet(page).locator('.scrolls').evaluate((box) => { box.scrollTop -= 8 })
      await redrawn(page)
    }
  })
})

test('SC-77, SC-09: la ricerca guarda in tutti i reparti, e scelto un reparto si svuota', async () => {
  await inOrder(async (page) => {
    const search = tablet(page).getByRole('searchbox', { name: 'Cerca un prodotto' })
    assert.equal(await tablet(page).locator('input, select, textarea, [role=combobox], [role=checkbox]').count(), 1)
    await search.fill('LATT')
    assert.deepEqual(await names(page), ['Latte fresco', 'Latte senza lattosio'])
    assert.equal(await lit(page).count(), 0)
    // vale anche il nome di un reparto: dentro ci sono tutti i suoi prodotti
    await search.fill('banco')
    assert.deepEqual(await names(page), BANCO)
    await search.fill('xyz')
    await tablet(page).getByText('Non c’è niente con questo nome.').waitFor()
    // Invio in una casella non compra e non apre niente
    await search.press('Enter')
    await choose(page, 'Banco frigo')
    await lit(page).getByText('Banco frigo').waitFor()
    assert.deepEqual([await search.inputValue(), (await names(page)).length], ['', SOLD.length + 1])
  })
})

test('SC-77: «Aggiungi» lascia il posto a «−», il numero e «+», e la riga in fondo dice quanti prodotti e quanto si paga; il «+» resta sotto il mouse', async () => {
  await inOrder(async (page) => {
    assert.deepEqual(await lines(cartBar(page)), ['Il carrello è vuoto.'])
    const bar = await where(cartBar(page))
    await add(page, 'Zucchero')
    // 8,40 € la merce, e 2 € il trasporto di un ordine con un collo (ME-25)
    await inBar(page, '10,40 €')
    assert.deepEqual(await lines(cartBar(page)), ['Carrello', '1 prodotto', '10,40 €', 'trasporto compreso', 'Guarda e paga'])
    const moved = await where(cartBar(page))
    assert.deepEqual([moved.y, moved.height], [bar.y, bar.height], 'la riga del carrello si è mossa')
    const plus = button(page, 'Un collo in più: Zucchero'), before = await where(plus)
    await plus.dblclick()
    await inBar(page, '28,20 €')
    assert.deepEqual(await where(plus), before, 'il «+» è scappato da sotto il mouse')
    await add(page, 'Penne')
    await inBar(page, '40,70 €')
    // finché le regole non hanno rifatto il conto si legge quello di prima: la riga non sparisce nemmeno per un attimo
    const read = await cartBar(page).evaluate(async (row: HTMLElement) => {
      const all: string[] = [], watcher = new MutationObserver(() => { all.push(row.innerText) })
      watcher.observe(row, { childList: true, characterData: true, subtree: true })
      document.querySelector<HTMLElement>('button[aria-label="Un collo in più: Zucchero"]')?.click()
      while (!row.innerText.includes('49,60')) await new Promise((done) => { requestAnimationFrame(done) })
      watcher.disconnect()
      return all.map((text) => text.replaceAll('\u00a0', ' ').replace(/\n+/g, ' | '))
    })
    for (const text of read) assert.match(text, /^Carrello \| 2 prodotti \| (40,70|49,60) € \| trasporto compreso \| Guarda e paga$/)
    // sulla tessera si legge quanti pezzi arriveranno: 4 × 12
    assert.deepEqual(await lines(tile(page, 'Zucchero')), ['48 pezzi', 'Zucchero', '8,40 €', '12 pezzi, ne hai 70', ', Da riordinare', '4', 'Vai al carrello'])
    // a 1 il «−» toglie il prodotto, e torna «Aggiungi»
    await button(page, 'Un collo in meno: Penne').click()
    await tile(page, 'Penne').getByText('Aggiungi', { exact: true }).waitFor()
    await inBar(page, '37,10 €')
    // non si è ancora pagato niente
    await balance(page, '2.450 €')
  })
})

test('SC-77: nella riga del carrello si vedono i primi cinque prodotti, e degli altri quanti sono', async () => {
  await inOrder(async (page) => {
    for (const name of DISPENSA.slice(0, 5)) await add(page, name)
    const drawn = cartBar(page).locator('[data-picture]')
    assert.deepEqual([await drawn.count(), await cartBar(page).getByText(/^\+\d+$/).count()], [5, 0])
    for (const name of DISPENSA.slice(5, 8)) await add(page, name)
    await cartBar(page).getByText('+3', { exact: true }).waitFor()
    assert.equal(await drawn.count(), 5)
  })
})

test('SC-170: quante tessere per fila in «Ordina», e la prima fila si vede intera anche con il carrello pieno', async () => {
  await inOrder(async (page) => {
    await add(page, 'Spaghetti')
    for (const [width, height, across] of [[1152, 620, 4], [1280, 720, 4], [1440, 900, 5], [1920, 1080, 7]] as const) {
      await resize(page, { width, height })
      const all = await Promise.all((await tiles(page).all()).slice(0, 9).map(where)), bar = await where(cartBar(page))
      assert.equal(all.filter(({ y }) => y === all[0].y).length, across, `a ${width} × ${height}`)
      assert.ok(all[0].y + all[0].height <= bar.y, `a ${width} × ${height} la prima fila finisce sotto il carrello`)
    }
  })
})

test('SC-78, ME-28: «Guarda e paga» mette i colli al posto del catalogo, che si possono ancora cambiare, e lo scontrino; «Paga» dice la cifra, ed è quella che si paga', async () => {
  await inOrder(async (page) => {
    await add(page, 'Spaghetti')
    await add(page, 'Spaghetti')
    await add(page, 'Penne')
    await review(page)
    await pay(page, '55,00 €').waitFor()
    assert.equal(await tablet(page).getByRole('searchbox').count(), 0)
    assert.deepEqual(await inCart(page), [['Spaghetti', '40,00 €', '2', '40 pezzi'], ['Penne', '12,00 €', '1', '24 pezzi']])
    assert.deepEqual(await receipt(page), ['Scontrino dell’ordine', '2 × Spaghetti', '40,00 €', '1 × Penne', '12,00 €', 'Trasporto', '3,00 €', 'Totale', '55,00 €', 'Dopo restano', '2.395,00 €'])
    await tablet(page).getByText('Arriva alle 10:30', { exact: true }).waitFor()
    await tablet(page).getByText('3 colli, in magazzino', { exact: true }).waitFor()
    // si cambiano qui: uno in più, e l'altro prodotto fino a farlo uscire
    await button(page, 'Un collo in più: Spaghetti').click()
    await button(page, 'Un collo in meno: Penne').click()
    await pay(page, '63,00 €').waitFor()
    assert.deepEqual(await inCart(page), [['Spaghetti', '60,00 €', '3', '60 pezzi']])
    // si torna al catalogo, e il carrello è ancora quello
    await button(page, 'Indietro: Dispensa').click()
    await inBar(page, '63,00 €')
    await review(page)
    // appena cambiato un collo sul pulsante c'è ancora la cifra di prima: un clic in quell'istante non paga niente (SC-07)
    await pay(page, '63,00 €').waitFor()
    await page.evaluate(async () => {
      const all = [...document.querySelectorAll('button')]
      all.find((node) => node.ariaLabel === 'Un collo in più: Spaghetti')?.click()
      await new Promise((done) => { setTimeout(done) })
      all.find((node) => node.textContent?.startsWith('Paga'))?.click()
    })
    await pay(page, '83,50 €').waitFor()
    await page.waitForTimeout(400)
    await balance(page, '2.450 €')
    // un doppio clic paga una volta sola
    await pay(page, '83,50 €').dblclick()
    await balance(page, '2.366,50 €')
    // al posto del carrello c'è ciò che si è appena ordinato; e tornando al catalogo il carrello è vuoto
    await tablet(page).getByRole('list', { name: 'Ordini inviati' }).getByText('80 pezzi').waitFor()
    await choose(page, 'Dispensa')
    await tablet(page).getByText('Il carrello è vuoto.').waitFor()
    assert.deepEqual(await lines(tile(page, 'Spaghetti')), ['Spaghetti', '20,00 €', '20 pezzi, ne hai 152', 'in viaggio', '80', 'Aggiungi'])
    await page.waitForTimeout(400)
    await balance(page, '2.366,50 €')
  })
})

/** Preme lì `times` volte in fretta, come conta i clic il browser: due colpi vicini sono un doppio clic. */
async function hurry(page: Page, thing: Locator, part: number, times: number): Promise<void> {
  const { x, y, width, height } = await where(thing)
  await page.mouse.move(x + width * part, y + height / 2)
  for (let clickCount = 1; clickCount <= times; clickCount++) {
    await page.mouse.down({ clickCount })
    await page.mouse.up({ clickCount })
    await redrawn(page)
  }
}

test('SC-77, SC-07: chi preme in fretta su «Aggiungi» li fa valere tutti, dove poi compare il «+»; dove compare il cestino il collo resta, e un doppio clic su «Guarda e paga» non paga', async () => {
  await inOrder(async (page) => {
    await hurry(page, button(page, 'Aggiungi Spaghetti'), 0.9, 5)
    await hurry(page, button(page, 'Aggiungi Penne'), 0.1, 2)
    await inBar(page, '116,50 €')
    const before = await tablet(page).getByText(/€$/).first().innerText()
    await hurry(page, button(page, 'Guarda e paga'), 0.5, 3)
    await tablet(page).getByRole('button', { name: /^Paga / }).waitFor()
    await page.waitForTimeout(400)
    assert.equal(await tablet(page).getByText(/€$/).first().innerText(), before)
    assert.deepEqual((await inCart(page)).map(([name, , crates]) => [name, crates]), [['Spaghetti', '5'], ['Penne', '1']])
  })
})

test('SC-78: fino a quattro prodotti il nastro è uno, fino a dieci sono due, poi diventano tessere; e niente esce mai dalla sua tessera', async () => {
  await inOrder(async (page) => {
    const all = [...DISPENSA, ...BANCO]
    /** I pulsanti e le scritte che sporgono dalla loro tessera, di lato o sotto. */
    const outside = (): Promise<string[]> => tablet(page).evaluate((panel) => [...panel.querySelectorAll('li.tile')].flatMap((one) => {
      const edge = one.getBoundingClientRect()
      return [...one.querySelectorAll('button, b, span')].filter((node) => node.tagName === 'BUTTON' || node.textContent).flatMap((node) => {
        const words = document.createRange()
        words.selectNodeContents(node)
        const { left, right, bottom } = node.tagName === 'BUTTON' ? node.getBoundingClientRect() : words.getBoundingClientRect()
        return left < edge.left - 0.5 || right > edge.right + 0.5 || bottom > edge.bottom + 0.5 ? [`${(one as HTMLElement).innerText.split('\n')[0]}: ${node.ariaLabel ?? node.textContent}`] : []
      })
    }))
    let put = 0
    // in una finestra stretta il nastro è lo stesso, ma due ne portano otto
    for (const [products, wide, narrow] of [[1, 1, 1], [4, 1, 1], [5, 2, 2], [8, 2, 2], [9, 2, 0], [10, 2, 0], [11, 0, 0]] as const) {
      await resize(page, { width: 1440, height: 900 })
      for (; put < products; put++) await add(page, all[put])
      await review(page)
      await pages(page).getByRole('button', { name: 'Ordina' }).and(page.locator('[aria-current]')).waitFor()
      for (const size of WINDOWS) {
        await resize(page, size)
        const about = `${products} prodotti a ${size.width} × ${size.height}`, belts = tablet(page).locator('[class*="--belt:"]')
        assert.equal(await tiles(page).filter({ has: page.getByRole('button', { name: /^Un collo in più/ }) }).count(), products, about)
        assert.equal(await belts.count(), size.width < 1300 ? narrow : wide, about)
        assert.deepEqual(await outside(), [], about)
      }
      await button(page, 'Aggiungi prodotti').click()
      await tiles(page).first().waitFor()
    }
  })
})

test('SC-78, SC-183: un nome lungo e un costo grande stanno tutti e due nella tessera, interi, a ogni misura; e quando il costo va sotto il nome, «−» e «+» restano dove sono', async () => {
  await inOrder(async (page) => {
    /** Le scritte del carrello tagliate con i puntini, e quelle che sporgono dalla tessera. */
    const wrong = (): Promise<string[]> => tablet(page).evaluate((panel) => [...panel.querySelectorAll('li.tile')].flatMap((one) => [...one.querySelectorAll('button, b')]
      .filter((node) => node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX === 'hidden' || node.getBoundingClientRect().right > one.getBoundingClientRect().right + 0.5).map((node) => node.ariaLabel ?? node.textContent)))
    for (const [at, name] of ['Latte senza lattosio', 'Latte fresco', 'Pasta fresca', 'Mozzarella'].entries()) {
      // dodici colli costano più di 100 €
      await add(page, name)
      await hurry(page, button(page, `Un collo in più: ${name}`), 0.5, 11)
      await review(page)
      for (const size of WINDOWS) {
        await resize(page, size)
        assert.equal((await inCart(page)).length, at + 1)
        assert.deepEqual(await wrong(), [], `${at + 1} prodotti a ${size.width} × ${size.height}`)
      }
      await button(page, 'Aggiungi prodotti').click()
      await tiles(page).first().waitFor()
    }
    // a 11,40 € il collo, al nono si passano i 100 €
    await resize(page, WINDOWS[0])
    await review(page)
    const less = button(page, 'Un collo in meno: Latte senza lattosio')
    for (let crates = 12; crates > 8; crates--) await less.click()
    await tiles(page).first().getByText('8', { exact: true }).waitFor()
    await redrawn(page)
    const before = await where(less)
    await button(page, 'Un collo in più: Latte senza lattosio').click()
    await tiles(page).first().getByText('9', { exact: true }).waitFor()
    await tiles(page).first().getByText('102,60 €').waitFor()
    assert.deepEqual(await where(less), before)
    // e i pulsanti di tutte le tessere stanno in fila, anche accanto a un costo rimasto di fianco al nome
    await tablet(page).getByRole('button', { name: 'Un collo in meno: Mozzarella' }).click({ clickCount: 9, delay: 5 })
    const all = await Promise.all((await tablet(page).getByRole('button', { name: /^Un collo in meno/ }).all()).map(where))
    assert.equal(new Set(all.map(({ y }) => Math.round(y))).size, 1, JSON.stringify(all))
  }, 'rules=real&game=full-plan')
})

test('SC-78: con tanti prodotti lo scontrino si riassume per reparto, e la somma è la stessa', async () => {
  await inOrder(async (page) => {
    await resize(page, { width: 1440, height: 900 })
    for (const name of DISPENSA.filter((one) => one !== 'Olio d’oliva')) await add(page, name)
    await add(page, 'Buste di carta')
    await review(page)
    // dieci righe ci stanno ancora: 112,80 la merce, 6,50 il trasporto
    await pay(page, '124,30 €').waitFor()
    assert.equal((await receipt(page)).filter((line) => line.startsWith('1 × ')).length, 10)
    await button(page, 'Aggiungi prodotti').click()
    await add(page, 'Yogurt')
    await add(page, 'Burro')
    await review(page)
    await pay(page, '169,30 €').waitFor()
    assert.deepEqual(await receipt(page), ['Scontrino dell’ordine', 'Dispensa', '9 prodotti', '112,80 €', 'Materiali', '1 prodotto', '5,00 €', 'Banco frigo', '2 prodotti', '44,00 €', 'Trasporto', '7,50 €', 'Totale', '169,30 €', 'Dopo restano', '2.280,70 €'])
  })
})

test('SC-78: pagato, si passa agli ordini inviati solo se il carrello è ancora davanti: chiuso il tablet resta chiuso, e in un’altra pagina si resta lì', async () => {
  await inOrder(async (page) => {
    // le regole finte rispondono dopo un ottavo di secondo: intanto si è già fatto altro
    const payAnd = (then: string): Promise<void> => page.evaluate((next) => {
      for (const name of ['Paga', next]) [...document.querySelectorAll('button')].find((node) => (node.ariaLabel ?? node.textContent)?.startsWith(name))?.click()
    }, then)
    await add(page, 'Penne')
    await review(page)
    await pay(page, '14,00 €').waitFor()
    await payAnd('Chiudi')
    await balance(page, '2.436 €')
    await page.waitForTimeout(400)
    assert.equal(await tablet(page).count(), 0, 'il tablet si è riaperto da solo')
    // il carrello pagato è vuoto lo stesso
    await page.keyboard.press('2')
    await tablet(page).getByText('Il carrello è vuoto.').waitFor()
    await tablet(page).getByRole('button', { name: 'Ordina merce' }).click()
    await add(page, 'Penne')
    await review(page)
    await pay(page, '14,00 €').waitFor()
    await payAnd('Magazzino')
    await balance(page, '2.422 €')
    await page.waitForTimeout(400)
    assert.deepEqual([await tablet(page).getByRole('list', { name: 'Ordini inviati' }).count(), await button(page, 'Magazzino').getAttribute('aria-current')], [0, 'page'])
  })
})

test('SC-78, ME-32: se non c’è posto per tutto non si paga, e sotto lo scontrino c’è l’ordine più piccolo che ci sta: si accetta con un clic', async () => {
  // un negozio appena aperto: di posto ci sono solo i sei colli dello scarico
  await inOrder(async (page) => {
    for (let times = 0; times < 4; times++) await add(page, 'Spaghetti')
    for (let times = 0; times < 4; times++) await add(page, 'Penne')
    await review(page)
    const off = pay(page, '133,50 €')
    await tablet(page).getByText('Non c’è posto per 2 colli').waitFor()
    assert.equal(await off.getAttribute('aria-disabled'), 'true')
    const before = await where(off)
    assert.deepEqual(await smaller(page).allInnerTexts(), ['4 × Spaghetti', '2 × Penne'])
    // né un clic né Invio pagano ciò che non ci sta
    await off.click({ force: true })
    await page.keyboard.press('Enter')
    await button(page, 'Tieni solo questi').click()
    const on = pay(page, '108,50 €')
    await on.waitFor()
    await balance(page, '1.500 €')
    assert.deepEqual(await where(on), before, 'il pulsante si è spostato')
    assert.equal(await button(page, 'Tieni solo questi').count(), 0)
    // Invio è come il pulsante (SC-165)
    await page.keyboard.press('Enter')
    await balance(page, '1.391,50 €')
  }, 'rules=real&game=new')
})

test('SC-78, ME-32: sette prodotti diversi senza un magazzino: si legge quali sei ci stanno, a ogni misura, e «Tieni solo questi» lascia proprio quelli', async () => {
  await inOrder(async (page) => {
    const seven = DISPENSA.slice(0, 7), six = seven.slice(0, 6)
    for (const name of seven) await add(page, name)
    await review(page)
    await tablet(page).getByText('Non c’è posto per 1 collo').waitFor()
    for (const size of WINDOWS) {
      await resize(page, size)
      const about = `a ${size.width} × ${size.height}`
      assert.deepEqual(await smaller(page).allInnerTexts(), six.map((name) => `1 × ${name}`), about)
      // ogni riga è alta come la sua scritta, e si vede senza scorrere; e lo scontrino dice ancora quanto costa il trasporto
      for (const row of [...await smaller(page).all(), tablet(page).getByText('Trasporto', { exact: true })]) {
        const seen = await row.evaluate((node) => {
          const words = document.createRange(), at = node.closest('.scrolls')?.getBoundingClientRect(), box = node.getBoundingClientRect()
          words.selectNodeContents(node)
          return { text: node.textContent, whole: box.height >= words.getBoundingClientRect().height - 1, inside: !!at && box.top >= at.top - 1 && box.bottom <= at.bottom + 1, bottom: box.bottom, end: at?.bottom }
        })
        assert.deepEqual(seen, { ...seen, whole: true, inside: true }, about)
      }
    }
    await button(page, 'Tieni solo questi').click()
    await pay(page, '79,50 €').waitFor()
    assert.deepEqual((await inCart(page)).map(([name, , crates]) => [name, crates]), six.map((name) => [name, '1']))
    await tablet(page).getByText('6 colli, allo scarico', { exact: true }).waitFor()
    await pay(page, '79,50 €').click()
    await balance(page, '1.420,50 €')
  }, 'rules=real&game=new')
})

test('SC-39, SC-78: se all’ultimo istante le regole dicono di no, il motivo si legge sopra «Paga», il carrello resta com’era e si può riprovare', async () => {
  await inOrder(async (page) => {
    await add(page, 'Penne')
    await review(page)
    const now = pay(page, '14,00 €')
    await now.click()
    const why = page.getByText('Ti mancano 12 €')
    await why.waitFor()
    const { x, y, width, height } = await where(why), under = await where(now)
    assert.ok(y + height <= under.y && x < under.x + under.width && x + width > under.x, JSON.stringify({ x, y, width, height, under }))
    await now.waitFor()
    await balance(page, '2.450 €')
    // un comando rifiutato ha finito di aspettare: il pulsante risponde di nuovo
    await page.mouse.move(4, 360)
    await button(page, 'Accetta').click()
    await now.click()
    await balance(page, '2.436 €')
    await tablet(page).getByRole('list', { name: 'Ordini inviati' }).getByText('24 pezzi').waitFor()
  }, 'refuse=yes')
})

test('SC-201: prima di pagare si legge che manca un frigo, che di buste non ce n’è e che dopo non bastano i soldi; e si può pagare lo stesso', async () => {
  // 100 €, tre scaffali già comprati e nessun frigorifero
  await inOrder(async (page) => {
    for (const name of ['Riso', 'Riso', 'Spaghetti', 'Spaghetti', 'Polenta']) await add(page, name)
    await review(page)
    await pay(page, '97,20 €').waitFor()
    assert.deepEqual(await warnings(page), ['Buste di carta: senza non si può aprire', 'Dopo restano 2,80 €: non bastano per le buste'])
    // con un collo di latte i soldi non bastano più: il motivo è sul pulsante, e del saldo dopo non si parla
    await button(page, 'Aggiungi prodotti').click()
    await add(page, 'Latte fresco')
    await review(page)
    await tablet(page).getByText('Ti mancano 12,10 €').waitFor()
    assert.deepEqual(await warnings(page), ['Latte fresco: manca un frigo', 'Buste di carta: senza non si può aprire'])
    assert.equal(await tablet(page).getByText('Dopo restano', { exact: true }).count(), 0)
    // tolti due colli e aggiunte le buste, resta solo il frigo
    for (const name of ['Riso', 'Spaghetti']) await button(page, `Un collo in meno: ${name}`).click()
    await button(page, 'Aggiungi prodotti').click()
    await add(page, 'Buste di carta')
    await review(page)
    await pay(page, '76,60 €').waitFor()
    assert.deepEqual(await warnings(page), ['Latte fresco: manca un frigo'])
    await pay(page, '76,60 €').click()
    await balance(page, '23,40 €')
  }, 'rules=real&game=first-furniture')
})

test('SC-161: l’avviso «senza buste non si può aprire» porta alle buste, in «Materiali»; nel carrello le mette chi gioca, e con «‹» ci si torna', async () => {
  await inOrder(async (page) => {
    const bags = button(page, 'Buste di carta: senza non si può aprire')
    await add(page, 'Riso')
    await review(page)
    await bags.click()
    await lit(page).getByText('Materiali').waitFor()
    await tile(page, 'Buste di carta').getByText('Aggiungi', { exact: true }).waitFor()
    await button(page, 'Indietro: Carrello').click()
    // non è entrato niente da solo
    await pay(page, '22,00 €').waitFor()
    assert.deepEqual((await inCart(page)).map(([name]) => name), ['Riso'])
    await bags.click()
    await add(page, 'Buste di carta')
    await review(page)
    await button(page, 'Un collo in più: Buste di carta').waitFor()
    await pay(page, '27,50 €').waitFor()
    assert.equal(await tablet(page).getByText('senza non si può aprire').count(), 0)
  }, 'rules=real&game=first-furniture')
})

test('SC-14, SC-11: chiuso e riaperto, «Prodotti» è dov’era: il punto del catalogo, il carrello', async () => {
  await inOrder(async (page) => {
    const again = async (): Promise<void> => {
      await page.keyboard.press('Escape')
      await tablet(page).waitFor({ state: 'detached' })
      await page.keyboard.press('2')
      await tablet(page).waitFor()
    }
    await choose(page, 'Banco frigo')
    await add(page, 'Budino')
    const before = await fromTop(tile(page, 'Budino'))
    await again()
    await tile(page, 'Budino').waitFor()
    await redrawn(page)
    assert.deepEqual([await fromTop(tile(page, 'Budino')), await lit(page).innerText()], [before, 'Banco frigo'])
    await review(page)
    await pay(page, '16,00 €').waitFor()
    await again()
    await pay(page, '16,00 €').waitFor()
    // tolto l'ultimo collo non c'è più niente da pagare, e un pulsante riporta ai prodotti (SC-11)
    await button(page, 'Un collo in meno: Budino').click()
    await tablet(page).getByText('Il carrello è vuoto.').waitFor()
    assert.equal(await tablet(page).getByRole('button', { name: /^Paga/ }).count(), 0)
    await tablet(page).getByRole('button', { name: 'Ordina merce' }).click()
    await tile(page, 'Budino').waitFor()
    await redrawn(page)
    assert.equal(await lit(page).innerText(), 'Banco frigo')
  })
})

test('SC-167: «Vai al carrello» è il primo Tab di «Ordina», e finché non è scelto non si vede e non sposta niente', async () => {
  await inOrder(async (page) => {
    const first = await whereStill(button(page, 'Aggiungi Riso'))
    await add(page, 'Penne')
    assert.deepEqual([await where(button(page, 'Aggiungi Riso')), await button(page, 'Vai al carrello').evaluateAll((all) => all.map((one) => one.clientWidth <= 1))], [first, [true, true]])
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('2')
    await tablet(page).waitFor()
    await page.keyboard.press('Tab')
    assert.equal(await chosen(page), 'Vai al carrello')
  })
})

test('SC-167: l’ordine si fa anche con la sola tastiera, e chi preme «Aggiungi» resta sul «+» che gli prende il posto', async () => {
  await inOrder(async (page) => {
    await tabTo(page, 'Aggiungi Spaghetti')
    await page.keyboard.press('Enter')
    await button(page, 'Un collo in più: Spaghetti').and(page.locator(':focus')).waitFor()
    await page.keyboard.press('Enter')
    await inBar(page, '42,50 €')
    // subito dopo «+» c'è «Vai al carrello», che col mouse non si vede: porta a «Guarda e paga» senza passare da tutto il catalogo
    await page.keyboard.press('Tab')
    await button(page, 'Vai al carrello').and(page.locator(':focus')).waitFor()
    await page.keyboard.press('Enter')
    await button(page, 'Guarda e paga').and(page.locator(':focus')).waitFor()
    await page.keyboard.press('Enter')
    await pay(page, '42,50 €').waitFor()
    await page.keyboard.press('Enter')
    await balance(page, '2.407,50 €')
  })
})
