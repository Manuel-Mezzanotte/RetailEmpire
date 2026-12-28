// «Ordina» nel tablet: i prodotti in riquadri, il carrello, il pagamento (capitolo 8, SC-77, SC-78, SC-201).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, tabTo, where, whereStill } from './looking'
import { balance, button, inShop, lines, tablet as anySection } from './shop-page'

const tablet = (page: Page): Locator => anySection(page, 'Prodotti')
const inOrder = (run: (page: Page) => Promise<void>, how = ''): Promise<void> => inShop(async (page) => {
  await button(page, 'Prodotti').click()
  await whereStill(tablet(page))
  await boxes(page).first().waitFor()
  await run(page)
}, how)
const boxes = (page: Page): Locator => tablet(page).getByRole('listitem')
const box = (page: Page, name: string): Locator => boxes(page).filter({ has: page.getByText(name, { exact: true }) })
const add = (page: Page, name: string): Promise<void> => box(page, name).getByRole('button', { name: '+1 collo' }).click()
const choose = (page: Page, group: string): Promise<void> => tablet(page).getByRole('navigation', { name: 'Reparti' }).getByRole('button', { name: group, exact: true }).click()
/** I nomi dei prodotti in vista, nell'ordine in cui si leggono. */
const shown = async (page: Page): Promise<string[]> => Promise.all((await boxes(page).all()).map(async (one) => (await lines(one)).filter((line) => !/^\d+ coll[oi]$/.test(line))[0]))
/** Il conto, a destra del carrello, una riga per volta. */
const bill = async (page: Page): Promise<string[]> => lines(tablet(page).locator('dl').locator('xpath=ancestor::div[contains(@class, "w-88")]'))
const review = (page: Page): Promise<void> => tablet(page).getByRole('button', { name: 'Guarda e paga' }).click()

test('SC-77: a sinistra i reparti e in fondo «Materiali»; un riquadro dice i pezzi del collo, quanti ne hai già, quanti stanno arrivando e quanto costa il collo intero', async () => {
  await inOrder(async (page) => {
    // in fondo, staccati, gli ordini già inviati: quanti sono si legge prima di aprirli
    assert.deepEqual(await lines(tablet(page).getByRole('navigation', { name: 'Reparti' })), ['Dispensa', 'Banco frigo', 'Materiali', 'Ordini inviati', '1'])
    assert.deepEqual(await shown(page), ['Spaghetti', 'Penne', 'Riso', 'Farina', 'Zucchero', 'Sale', 'Aceto', 'Polenta'])
    // gli stessi numeri del disegno di SC-77
    const wanted = { Spaghetti: ['20 pz, ne hai 12', '20,00 €'], Penne: ['24 pz, ne hai 0', '12,00 €'], Riso: ['10 pz, ne hai 4 +10', '20,00 €'], Farina: ['12 pz, ne hai 0', '6,60 €'] }, drawn = new Set<string | null>()
    for (const [name, [have, cost]] of Object.entries(wanted)) {
      const one = box(page, name)
      assert.deepEqual(await lines(one), [name, have, cost, '+1 collo'])
      drawn.add(await one.locator('[aria-hidden][style*="url("]').getAttribute('style'))
    }
    assert.equal(drawn.size, 4, 'ogni prodotto ha la sua immagine')
    await button(page, 'Pagina dopo').click()
    assert.deepEqual(await shown(page), ['Couscous'])
    await choose(page, 'Banco frigo')
    assert.deepEqual(await shown(page), ['Latte fresco', 'Latte senza lattosio', 'Yogurt', 'Burro', 'Panna', 'Mozzarella', 'Ricotta', 'Uova'])
    await choose(page, 'Materiali')
    assert.deepEqual(await lines(box(page, 'Buste di carta')), ['Buste di carta', '100 pz, ne hai 0', '5,00 €', '+1 collo'])
    // la ⓘ è una sola, e si legge passandoci sopra
    const about = tablet(page).getByRole('button', { name: 'Che cosa vuol dire: Prezzo del collo' })
    assert.equal(await page.getByText('Il prezzo è quello di tutto il collo, non di un pezzo.').count(), 0)
    await about.hover()
    await page.getByText('Il prezzo è quello di tutto il collo, non di un pezzo.').waitFor()
  }, 'show=full')
})

test('SC-77, SC-09: la ricerca guarda in tutti i reparti, e scelto un reparto si svuota', async () => {
  await inOrder(async (page) => {
    const search = tablet(page).getByRole('searchbox', { name: 'Cerca un prodotto' })
    assert.equal(await tablet(page).locator('input, select, textarea, [role=combobox], [role=checkbox]').count(), 1)
    await search.fill('LAT')
    assert.deepEqual(await shown(page), ['Latte fresco', 'Latte senza lattosio'])
    assert.equal(await tablet(page).getByRole('navigation', { name: 'Reparti' }).locator('[aria-current]').count(), 0)
    // vale anche il nome di un reparto: dentro ci sono tutti i suoi prodotti
    await search.fill('banco')
    assert.equal((await shown(page)).length, 8)
    await search.fill('xyz')
    await tablet(page).getByText('Non c’è niente con questo nome.').waitFor()
    // Invio in una casella non compra e non apre niente
    await search.press('Enter')
    await choose(page, 'Banco frigo')
    assert.deepEqual([await search.inputValue(), (await shown(page)).length], ['', 8])
  })
})

test('SC-77: «+1 collo» lo mette nel carrello, che sotto dice quanti colli e quanto costano; e il pulsante resta sotto il mouse', async () => {
  await inOrder(async (page) => {
    const footer = tablet(page).locator('footer'), plus = box(page, 'Zucchero').getByRole('button', { name: '+1 collo' }), before = await where(plus)
    assert.deepEqual(await lines(footer), ['Il carrello è vuoto.'])
    await plus.click()
    await footer.getByText('Carrello: 1 collo · 8,40 €').waitFor()
    assert.deepEqual(await where(plus), before)
    await plus.dblclick()
    await add(page, 'Penne')
    await footer.getByText('Carrello: 4 colli · 37,20 €').waitFor()
    // finché le regole non hanno rifatto il conto si legge quello di prima: la riga non sparisce nemmeno per un attimo
    const read = await footer.evaluate(async (row: HTMLElement) => {
      const all: string[] = [], watcher = new MutationObserver(() => { all.push(row.innerText) })
      watcher.observe(row, { childList: true, characterData: true, subtree: true })
      row.closest('[role=dialog]')?.querySelector<HTMLElement>('li:nth-of-type(5) span > button')?.click()
      await new Promise((done) => { setTimeout(done, 400) })
      watcher.disconnect()
      return all.map((text) => text.replaceAll('\u00a0', ' ').replace(/\n+/, ' | '))
    })
    assert.deepEqual([...new Set(read)], ['Carrello: 5 colli · 45,60 € | Guarda e paga'])
    // sul prodotto si legge quanti ce ne sono già
    assert.deepEqual([await lines(box(page, 'Zucchero')), (await lines(box(page, 'Penne')))[0]], [['4 colli', 'Zucchero', '12 pz, ne hai 100', '8,40 €', '+1 collo'], '1 collo'])
    // non si è ancora pagato niente
    await balance(page, '2.450 €')
  })
})

test('i numeri di SC-170: con i venti prodotti del gioco le due file di riquadri, e in una finestra grande le tre, si vedono intere anche con il carrello pieno', async () => {
  await inOrder(async (page) => {
    await add(page, 'Spaghetti')
    for (const section of ['Prodotti', 'Costruisci'] as const) {
      await anySection(page, 'Prodotti').or(anySection(page)).getByRole('navigation').first().getByRole('button', { name: section, exact: true }).click()
      const panel = anySection(page, section)
      for (const [width, height, least, rows] of [[1152, 620, 80, 2], [1280, 720, 100, 2], [1920, 1080, 130, 3]] as const) {
        await resize(page, { width, height })
        for (const group of section === 'Prodotti' ? ['Dispensa', 'Banco frigo'] : ['Tutto']) {
          await panel.getByRole('navigation').getByRole('button', { name: group, exact: true }).click()
          const about = `${section}, ${group}, ${width} × ${height}`, list = panel.getByRole('list').last()
          const { inside, seen } = await list.evaluate((node) => ({ inside: node.parentElement?.scrollHeight ?? 0, seen: node.parentElement?.clientHeight ?? 0 }))
          assert.ok(inside <= seen, `${about}: scorre, ${inside} su ${seen}`)
          const { height: picture } = await where(panel.getByRole('listitem').first().locator('[aria-hidden]').first()), { height: one } = await where(panel.getByRole('listitem').first())
          assert.ok(picture >= least && Math.floor(seen / one) === rows, `${about}: immagine ${picture}, riquadro ${one} su ${seen}`)
        }
      }
    }
  })
})

test('SC-78, ME-28: «Guarda e paga» mette al posto dei riquadri i colli, che si possono ancora cambiare, e il conto; «Paga» dice la cifra, ed è quella che si paga', async () => {
  await inOrder(async (page) => {
    await add(page, 'Spaghetti')
    await add(page, 'Spaghetti')
    await add(page, 'Penne')
    await review(page)
    await tablet(page).getByRole('button', { name: 'Paga 55,00 €' }).waitFor()
    assert.equal(await tablet(page).getByRole('searchbox').count(), 0)
    const rows = tablet(page).getByRole('list').first().getByRole('listitem')
    assert.deepEqual(await Promise.all((await rows.all()).map(lines)), [['Spaghetti', '40 pezzi', '−1', '2 colli', '+1', '40,00 €'], ['Penne', '24 pezzi', '−1', '1 collo', '+1', '12,00 €']])
    assert.deepEqual(await bill(page), ['Merce: 3 colli, 64 pezzi', '52,00 €', 'Trasporto', '3,00 €', 'Totale', '55,00 €', 'Dopo restano', '2.395,00 €', '3 colli arrivano alle 10:30', 'Andranno tutti in magazzino', 'Paga 55,00 €'])
    // si cambiano qui: uno in più, e l'altro prodotto fino a farlo uscire
    await button(page, '+1 collo: Spaghetti').click()
    await button(page, '−1 collo: Penne').click()
    await tablet(page).getByRole('button', { name: 'Paga 63,00 €' }).waitFor()
    assert.deepEqual(await Promise.all((await rows.all()).map(lines)), [['Spaghetti', '60 pezzi', '−1', '3 colli', '+1', '60,00 €']])
    // si torna al reparto, e il carrello è ancora quello
    await button(page, 'Indietro: Dispensa').click()
    await tablet(page).getByText('Carrello: 3 colli · 60,00 €').waitFor()
    await review(page)
    // appena cambiato un collo sul pulsante c'è ancora la cifra di prima: un clic in quell'istante non paga niente (SC-07)
    await tablet(page).getByRole('button', { name: 'Paga 63,00 €' }).waitFor()
    await page.evaluate(async () => {
      const all = [...document.querySelectorAll('button')]
      all.find((node) => node.ariaLabel === '+1 collo: Spaghetti')?.click()
      await new Promise((done) => { setTimeout(done) })
      all.find((node) => node.textContent?.startsWith('Paga'))?.click()
    })
    const pay = tablet(page).getByRole('button', { name: 'Paga 83,50 €' })
    await pay.waitFor()
    await page.waitForTimeout(400)
    await balance(page, '2.450 €')
    // un doppio clic paga una volta sola
    await pay.dblclick()
    await balance(page, '2.366,50 €')
    // al posto del carrello c'è ciò che si è appena ordinato; e tornando al reparto il carrello è vuoto
    await tablet(page).getByRole('table', { name: 'Ordini inviati' }).getByText('Spaghetti · 4 colli').waitFor()
    await choose(page, 'Dispensa')
    await tablet(page).getByText('Il carrello è vuoto.').waitFor()
    assert.equal((await lines(box(page, 'Spaghetti')))[1], '20 pz, ne hai 152 +80')
    await page.waitForTimeout(400)
    await balance(page, '2.366,50 €')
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
    await tablet(page).getByRole('button', { name: 'Paga 14,00 €' }).waitFor()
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
    await tablet(page).getByRole('button', { name: 'Paga 14,00 €' }).waitFor()
    await payAnd('Magazzino')
    await balance(page, '2.422 €')
    await page.waitForTimeout(400)
    assert.deepEqual([await tablet(page).getByRole('table', { name: 'Ordini inviati' }).count(), await button(page, 'Magazzino').getAttribute('aria-current')], [0, 'page'])
  })
})

test('SC-78, ME-32: se non c’è posto per tutto non si paga, e sotto il conto c’è l’ordine più piccolo che ci sta: si accetta con un clic', async () => {
  // un negozio appena aperto: di posto ci sono solo i sei colli dello scarico
  await inOrder(async (page) => {
    for (let times = 0; times < 4; times++) await add(page, 'Spaghetti')
    for (let times = 0; times < 4; times++) await add(page, 'Penne')
    await review(page)
    const pay = tablet(page).getByRole('button', { name: /^Paga/ })
    await tablet(page).getByText('Non c’è posto per 2 colli').waitFor()
    assert.deepEqual([await pay.innerText(), await pay.getAttribute('aria-disabled')], ['Paga 133,50\u00a0€', 'true'])
    const off = await where(pay), read = await bill(page), from = read.indexOf('Un ordine più piccolo, che ci sta:')
    assert.deepEqual(read.slice(from, from + 4), ['Un ordine più piccolo, che ci sta:', 'Tieni solo questi', 'Spaghetti · 4 colli', 'Penne · 2 colli'])
    // né un clic né Invio pagano ciò che non ci sta
    await pay.click({ force: true })
    await page.keyboard.press('Enter')
    await button(page, 'Tieni solo questi').click()
    await tablet(page).getByRole('button', { name: 'Paga 108,50 €' }).waitFor()
    await balance(page, '1.500 €')
    const on = await where(pay)
    assert.deepEqual([on.x + on.width, on.y], [off.x + off.width, off.y], 'il pulsante si è spostato')
    assert.equal(await button(page, 'Tieni solo questi').count(), 0)
    // Invio è come il pulsante (SC-165)
    await page.keyboard.press('Enter')
    await balance(page, '1.391,50 €')
  }, 'rules=real&game=new')
})

test('SC-39, SC-78: se all’ultimo istante le regole dicono di no, il motivo si legge sopra «Paga», il carrello resta com’era e si può riprovare', async () => {
  await inOrder(async (page) => {
    await add(page, 'Penne')
    await review(page)
    const pay = tablet(page).getByRole('button', { name: 'Paga 14,00 €' })
    await pay.click()
    const why = page.getByText('Ti mancano 12 €')
    await why.waitFor()
    const { x, y, width, height } = await where(why), under = await where(pay)
    assert.ok(y + height <= under.y && x < under.x + under.width && x + width > under.x, JSON.stringify({ x, y, width, height, under }))
    await pay.waitFor()
    await balance(page, '2.450 €')
    // un comando rifiutato ha finito di aspettare: il pulsante risponde di nuovo
    await page.mouse.move(4, 360)
    await button(page, 'Accetta').click()
    await pay.click()
    await balance(page, '2.436 €')
    await tablet(page).getByRole('table', { name: 'Ordini inviati' }).getByText('Penne · 1 collo').waitFor()
  }, 'refuse=yes')
})

test('SC-201: prima di pagare si legge che manca un frigo, che di buste non ce n’è e che dopo non bastano i soldi; e si può pagare lo stesso', async () => {
  // 100 €, tre scaffali già comprati e nessun frigorifero
  await inOrder(async (page) => {
    for (const name of ['Riso', 'Riso', 'Spaghetti', 'Spaghetti', 'Polenta']) await add(page, name)
    await review(page)
    /** Ciò che si legge fra dove andranno i colli e il pulsante. */
    const notes = async (): Promise<string[]> => {
      const read = await bill(page), from = read.findIndex((line) => line.startsWith('Andranno'))
      assert.ok(from > 0, read.join(' | '))
      return read.slice(from + 1, read.findIndex((line) => line.startsWith('Paga') || line.startsWith('Ti mancano')))
    }
    await tablet(page).getByRole('button', { name: 'Paga 97,20 €' }).waitFor()
    assert.deepEqual(await notes(), ['Buste di carta: senza non si può aprire', 'Dopo restano 2,80 €: non bastano per le buste'])
    // con un collo di latte i soldi non bastano più: il motivo è sul pulsante, e del saldo dopo non si parla
    await choose(page, 'Banco frigo')
    await add(page, 'Latte fresco')
    await review(page)
    await tablet(page).getByText('Ti mancano 12,10 €').waitFor()
    assert.deepEqual(await notes(), ['Latte fresco: manca un frigo', 'Buste di carta: senza non si può aprire'])
    assert.equal(await tablet(page).getByText('Dopo restano', { exact: true }).count(), 0)
    // tolti due colli e aggiunte le buste, resta solo il frigo
    for (const name of ['Riso', 'Spaghetti']) await button(page, `−1 collo: ${name}`).click()
    await choose(page, 'Materiali')
    await add(page, 'Buste di carta')
    await review(page)
    await tablet(page).getByRole('button', { name: 'Paga 76,60 €' }).waitFor()
    assert.deepEqual(await notes(), ['Latte fresco: manca un frigo'])
    await tablet(page).getByRole('button', { name: 'Paga 76,60 €' }).click()
    await balance(page, '23,40 €')
  }, 'rules=real&game=first-furniture')
})

test('SC-161: l’avviso «senza buste non si può aprire» porta alle buste, in «Materiali»; nel carrello le mette chi gioca, e con «‹» ci si torna', async () => {
  await inOrder(async (page) => {
    await add(page, 'Riso')
    await review(page)
    await button(page, 'Buste di carta: senza non si può aprire').click()
    await tablet(page).getByRole('button', { name: 'Materiali' }).and(page.locator('[aria-current], [aria-pressed=true]')).waitFor()
    await tablet(page).getByRole('listitem').filter({ hasText: 'Buste di carta' }).waitFor()
    await button(page, 'Indietro: Carrello').click()
    // non è entrato niente da solo
    await tablet(page).getByRole('button', { name: /^Paga / }).waitFor()
    assert.deepEqual([await button(page, '+1 collo: Buste di carta').count(), await button(page, '+1 collo: Riso').count()], [0, 1])
    await button(page, 'Buste di carta: senza non si può aprire').click()
    await add(page, 'Buste di carta')
    await review(page)
    await button(page, '+1 collo: Buste di carta').waitFor()
    await page.waitForTimeout(300)
    assert.equal(await tablet(page).getByText('senza non si può aprire').count(), 0)
  }, 'rules=real&game=first-furniture')
})

test('SC-14: chiuso e riaperto, «Prodotti» è dov’era: il reparto, la pagina, il carrello', async () => {
  await inOrder(async (page) => {
    const again = async (): Promise<void> => {
      await page.keyboard.press('Escape')
      await tablet(page).waitFor({ state: 'detached' })
      await page.keyboard.press('2')
      await tablet(page).waitFor()
    }
    await choose(page, 'Banco frigo')
    await button(page, 'Pagina dopo').click()
    await add(page, 'Budino')
    await again()
    await box(page, 'Budino').waitFor()
    assert.deepEqual(await shown(page), ['Budino', 'Pasta fresca'])
    await review(page)
    await tablet(page).getByRole('button', { name: /^Paga/ }).waitFor()
    await again()
    await tablet(page).getByRole('button', { name: 'Paga 16,00 €' }).waitFor()
    // tolto l'ultimo collo non c'è più niente da pagare, e un pulsante riporta ai prodotti (SC-11)
    await button(page, '−1 collo: Budino').click()
    await tablet(page).getByText('Il carrello è vuoto.').waitFor()
    assert.equal(await tablet(page).getByRole('button', { name: /^Paga/ }).count(), 0)
    await tablet(page).getByRole('button', { name: 'Ordina merce' }).click()
    assert.deepEqual(await shown(page), ['Budino', 'Pasta fresca'])
  })
})

test('SC-167: l’ordine si fa anche con la sola tastiera', async () => {
  await inOrder(async (page) => {
    await tabTo(page, '+1 collo')
    await page.keyboard.press('Enter')
    await button(page, 'Guarda e paga').waitFor()
    await tabTo(page, 'Guarda e paga')
    await page.keyboard.press('Enter')
    await tablet(page).getByRole('button', { name: 'Paga 22,00 €' }).waitFor()
    await page.keyboard.press('Enter')
    await balance(page, '2.428 €')
  })
})
