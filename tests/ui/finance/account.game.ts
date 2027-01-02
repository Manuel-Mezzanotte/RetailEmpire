// «Conto» (SC-86), dentro il gioco e con i conti delle regole vere. Le righe piene, scritte a mano, sono quelle dell'esempio finto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, whereStill } from '../looking'
import { button, lines, tablet as anySection } from '../shop-page'
import { cents, inFinance, openFinance, rows, sum, tab, tablet, TENTH_DAY } from './finance-page'

const part = (page: Page, name: string): Locator => tablet(page).getByRole('region', { name, exact: true })
const title = (page: Page): Locator => tablet(page).getByRole('heading', { level: 2 })
const day = async (page: Page): Promise<string> => (await lines(title(page))).join('')
/** Aspetta il conto di un giorno: il titolo lo dice con il suo numero, tranne quello di oggi. */
const dayIs = (page: Page, number: number, today = 0): Promise<void> => title(page).getByText(number === today ? /^Soldi di oggi, / : new RegExp(`, giorno ${number}$`)).waitFor()
/** Le colonne degli ultimi sette giorni: ognuna è un pulsante, e dice i suoi soldi. */
const columns = (page: Page): Locator => tablet(page).getByRole('list', { name: 'I soldi, giorno per giorno' }).getByRole('button')
const column = (page: Page, name: RegExp): Locator => tablet(page).getByRole('list', { name: 'I soldi, giorno per giorno' }).getByRole('button', { name })
const turn = (page: Page, name: 'Il giorno prima' | 'Il giorno dopo'): Promise<void> => tablet(page).getByRole('button', { name, exact: true }).click()
/** Le cinque caselle dei soldi, in centesimi. Ognuna è una cifra e la sua voce. */
const money = async (page: Page): Promise<Record<string, number>> => {
  const said = await lines(part(page, 'Conto'))
  return Object.fromEntries(said.flatMap((amount, i) => (i % 2 === 0 ? [[said[i + 1], cents(amount)]] : [])))
}
/** Gli scontrini, e quanti sono usciti senza comprare. */
const customers = async (page: Page): Promise<number[]> => (await tablet(page).locator('dl').first().locator('dd').allInnerTexts()).map(Number)
/** I motivi di chi non ha comprato, dal primo, compresi quelli che si vedono scorrendo. */
const causes = (page: Page): Locator => tablet(page).locator('li[data-money=missed]')
const cause = (page: Page, product: string): Locator => causes(page).filter({ hasText: product })
/** Le scritte di un motivo dopo il suo pulsante: la fotografia dell'ultimo caso, se è aperta. */
const moment = async (page: Page, product: string): Promise<string[]> => (await lines(cause(page, product))).slice(5)

test('SC-86: il conto di un giorno è un’operazione, dagli incassi ai soldi di quel giorno, con i segni in mezzo; sotto, quanto valevano le vendite perse e perché', async () => {
  await inFinance(async (page) => {
    assert.equal(await day(page), 'Soldi di venerdì, giorno 33')
    assert.deepEqual(await lines(part(page, 'Conto')), [
      '+98,80 €', 'Incassi', '−67,40 €', 'Merce comprata', '0,00 €', 'Costruzioni', '−3,00 €', 'Trasporto', '+28,40 €', 'Soldi di venerdì',
    ])
    // 98,80 − 67,40 − 0 − 3 = 28,40: fra una tessera e l'altra c'è il segno giusto
    assert.deepEqual(await part(page, 'Conto').getByRole('img').evaluateAll((all) => all.map((sign) => sign.getAttribute('aria-label')).filter(Boolean)), ['meno', 'meno', 'meno', 'uguale'])
    assert.deepEqual(await customers(page), [40, 11])
    // 14,20 + 9 + 7,80 = 31 €; i motivi, con chi è uscito perché si chiudeva, fanno gli undici di sopra
    assert.deepEqual(await lines(part(page, 'Vendite perse')), [
      'Vendite perse', '31,00 €', 'Il negozio chiudeva: 1 cliente',
      'Latte fresco', '14,20 €', 'Mancava', '5 clienti', 'Portami lì', '€', 'Prezzo troppo alto', '9,00 €', '3 clienti', 'Portami lì', 'Pasta fresca', '7,80 €', 'Mancava', '2 clienti', 'Portami lì',
    ])
    // il bordo sotto dice che soldi sono (AS-28): anche la tessera con la somma è di vendite mancate, e una casella a zero non ha colore
    assert.deepEqual(await tablet(page).locator('section .tile').evaluateAll((all) => all.map((tile) => tile.getAttribute('data-money'))), ['gain', 'loss', null, 'loss', 'gain', 'missed', 'missed', 'missed', 'missed'])
  }, 'show=full')
})

test('SC-86, SO-34: cliccando una colonna si apre il conto di quel giorno, e con ‹ si va ancora prima; in ognuno i conti tornano con il registro', async () => {
  await inFinance(async (page) => {
    // il tempo è fermo finché non lo si fa partire: niente cambia sotto gli occhi
    await tab(page, 'Registro').click()
    const ledger = await rows(page), names: string[] = []
    await tab(page, 'Conto').click()
    await dayIs(page, 10, 10)
    // le colonne sono sette, da giovedì a oggi: quelle dei primi giorni compaiono andando indietro
    await columns(page).filter({ hasText: /Gio/ }).getByText(/^[+−]?\d/).waitFor()
    assert.equal(await columns(page).count(), 7)
    for (let number = 10; number >= 1; number--) {
      if (number >= 4 && number < 10) await column(page, new RegExp(`, giorno ${number}(:|$)`)).click()
      else if (number < 4) await turn(page, 'Il giorno prima')
      await dayIs(page, number, 10)
      names.push(await day(page))
      const is = await money(page), [receipts, without] = await customers(page)
      const mine = ledger.filter((row) => (number === 10 ? row.day === 'Oggi, mercoledì' : number > 2 ? row.day === ['Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica', 'Lunedì', 'Martedì'][number - 3] || row.day === `Mercoledì · giorno ${number}` : row.day.endsWith(`giorno ${number}`)))
      const sales = mine.filter(({ name }) => / scontrin[oi]$|^Incassi$/.test(name))
      assert.equal(is.Incassi, sum(sales.map(({ amount }) => cents(amount))), `gli incassi del giorno ${number}`)
      // ogni movimento del registro è in una casella, e una sola: la somma delle prime quattro è la quinta, e sono i soldi che si sono mossi
      const total = Object.entries(is).find(([name]) => name.startsWith('Soldi di '))?.[1] ?? NaN
      assert.equal(total, is.Incassi + is['Merce comprata'] + is.Costruzioni + is.Trasporto, `le caselle del giorno ${number}`)
      assert.equal(total, sum(mine.map(({ amount }) => cents(amount))), `i soldi del giorno ${number}`)
      // la cifra grande e la sua colonna dicono gli stessi soldi dell'operazione
      const chosen = tablet(page).locator('[aria-current=date]')
      assert.deepEqual([cents((await title(page).locator('xpath=following-sibling::b').innerText())), cents(await chosen.getAttribute('aria-label') ?? '')], [total, total], `la cifra grande del giorno ${number}`)
      // il trasporto si paga nel giorno dell'ordine, qui il nono: 1,50 € e quattro colli
      assert.equal(is.Trasporto, number === 9 ? -350 : 0, `il trasporto del giorno ${number}`)
      if (number > 2) assert.equal(receipts, sum(sales.map(({ name }) => parseInt(name, 10))), `gli scontrini del giorno ${number}`)
      // chi non ha comprato è nei motivi, o usciva perché si chiudeva; e la somma in viola è quella dei motivi
      const said = await Promise.all((await causes(page).all()).map(lines)), [, all, closing] = await lines(part(page, 'Vendite perse'))
      const counts = [...said.map((one) => one.find((line) => /^\d+ client[ei]$/.test(line)) ?? ''), /^Il negozio chiudeva: /.test(closing) ? closing : '0'].map((text) => Number(/\d+/.exec(text)?.[0]))
      assert.deepEqual([sum(counts), sum(said.map((one) => cents(one.find((line) => /^[\d.]+,\d\d.€$/.test(line)) ?? '')))], [without, cents(all)], `chi non ha comprato il giorno ${number}`)
    }
    assert.deepEqual([names[0], names[1], names[9]], ['Soldi di oggi, mercoledì', 'Soldi di martedì, giorno 9', 'Soldi di lunedì, giorno 1'])
    assert.equal(await tablet(page).getByRole('button', { name: 'Il giorno prima' }).count(), 0, 'prima del primo giorno non c’è niente')
    for (let number = 2; number <= 10; number++) {
      await turn(page, 'Il giorno dopo')
      await dayIs(page, number, 10)
    }
    assert.equal(await tablet(page).getByRole('button', { name: 'Il giorno dopo' }).count(), 0, 'dopo oggi non c’è niente')
  })
})

test('SC-86: una colonna sale se il saldo è cresciuto e scende se è calato, ed è alta quanto i suoi soldi; un giorno a zero non ne ha', async () => {
  await inFinance(async (page) => {
    await column(page, /giorno 9: −[\d,]+ €$/).waitFor()
    // giovedì, venerdì e sabato si vende; la domenica e il lunedì si è chiusi; martedì si ordina merce per più di ciò che si vende; e oggi si compra
    // un arredo da 350 €: è il giorno più rosso
    const tall = await columns(page).evaluateAll((all) => all.map((one) => {
      const bar = one.children[0].getBoundingClientRect(), ground = one.closest('ul')?.previousElementSibling?.getBoundingClientRect().bottom ?? 0
      return { up: ground - bar.top, down: bar.bottom - ground, said: one.textContent, label: one.getAttribute('aria-label') ?? '' }
    })), size = tall[6].down / (cents(tall[6].label) / -100)
    assert.deepEqual(tall.map(({ said }) => said?.replace(/\d+/, (figure) => (figure === '0' ? '0' : 'n'))), ['+nGio', '+nVen', '+nSab', '0Dom', '0Lun', '−nMar', '−nOggi'])
    // ogni cifra è quella del suo nome, senza i centesimi
    assert.deepEqual(tall.map(({ said }) => Number(/\d+/.exec(said ?? '')?.[0])), tall.map(({ label }) => Math.round(Math.abs(cents(label)) / 100)))
    for (const { up, down, label } of tall) {
      const money = cents(label) / 100
      assert.ok(Math.abs(up - Math.max(0, money) * size) < 1.5 && Math.abs(down + Math.min(0, money) * size) < 1.5, JSON.stringify({ label, up, down, size }))
    }
  })
})

test('SC-86: una cifra da più di mille euro sta dentro la sua colonna: due giorni così, vicini, non si toccano', async () => {
  await inFinance(async (page) => {
    // qui le colonne sono più strette che in una finestra da 1280
    await resize(page, { width: 1440, height: 900 })
    await column(page, /, giorno 4(:|$)/).click()
    await turn(page, 'Il giorno prima')
    // 5.320 € di arredi, 518,70 di merce e 50 di buste, meno gli scontrini di quel giorno
    const figure = column(page, /, giorno 1(:|$)/).getByText(/^−5\.\d{3}$/)
    await figure.waitFor()
    const [wide, room] = await figure.evaluate((one) => {
      const text = document.createRange()
      text.selectNodeContents(one)
      return [text.getBoundingClientRect().width, one.getBoundingClientRect().width]
    })
    assert.ok(wide <= room - 3, `la cifra è larga ${wide}, e la colonna ${room}`)
  })
})

test('SC-86, CL-99: cliccando un motivo si apre la fotografia dell’ultimo caso al posto degli altri due, e ricliccandolo si chiude', async () => {
  await inFinance(async (page) => {
    const click = (name: string): Promise<void> => tablet(page).getByRole('button', { name, exact: true }).click(), before = await whereStill(cause(page, 'Latte fresco'))
    // com'era il frigo alle 18:12, e che cosa faceva chi gioca
    await click('L’ultima volta che mancava: Latte fresco')
    assert.deepEqual(await moment(page, 'Latte fresco'), [
      'L’ultimo caso, alle 18:12', 'Ripiano vuoto: Frigorifero a due porte 1, terzo ripiano a sinistra.', 'In magazzino 24 pezzi, allo scarico 0.', 'Stavi servendo: Cassa 1.',
    ])
    // niente si sposta: la tessera si allarga e basta
    const open = await whereStill(cause(page, 'Latte fresco'))
    assert.deepEqual([await causes(page).count(), open.x, open.y, open.height], [1, before.x, before.y, before.height])
    await click('L’ultima volta che mancava: Latte fresco')
    assert.deepEqual(await lines(cause(page, 'Latte fresco')), ['Latte fresco', '14,20 €', 'Mancava', '5 clienti', 'Portami lì'])
    assert.equal(await causes(page).count(), 3)
    await click('L’ultima volta che un prezzo era troppo alto')
    assert.deepEqual(await moment(page, 'Prezzo troppo alto'), ['L’ultimo caso, alle 11:05', 'Riso', 'Costava 3,00 €: avrebbe pagato fino a 2,80 €.'])
    await click('L’ultima volta che un prezzo era troppo alto')
    await click('L’ultima volta che mancava: Pasta fresca')
    assert.deepEqual(await moment(page, 'Pasta fresca'), ['L’ultimo caso, alle 16:40', 'Non aveva un ripiano in sala.', 'In magazzino 0 pezzi, allo scarico 0.', 'Non stavi facendo niente.'])
  }, 'show=full')
})

test('SC-86, CL-99: con le regole vere la fotografia c’è per i giorni recenti; di quelli più vecchi resta il motivo, che non si apre', async () => {
  await inFinance(async (page) => {
    const opens = causes(page).locator('button[aria-expanded]')
    await turn(page, 'Il giorno prima')
    await dayIs(page, 9)
    assert.equal(await opens.count(), await causes(page).count(), 'il giorno 9 ha tutte le fotografie')
    await opens.first().click()
    await tablet(page).getByText(/^L’ultimo caso, alle \d\d:\d\d$/).waitFor()
    // girando il giorno la fotografia si chiude: è di un altro conto
    await turn(page, 'Il giorno prima')
    await dayIs(page, 8)
    assert.equal(await tablet(page).getByText(/^L’ultimo caso/).count(), 0)
    // il giorno 3 è di sette giorni fa, il 2 di otto: i motivi ci sono ancora, con la cifra
    for (let number = 7; number >= 3; number--) {
      await turn(page, 'Il giorno prima')
      await dayIs(page, number)
    }
    assert.ok(await opens.count() > 0, 'il giorno 3 ha ancora la fotografia')
    await turn(page, 'Il giorno prima')
    await dayIs(page, 2)
    assert.equal(await opens.count(), 0)
    assert.ok((await lines(causes(page).first())).some((line) => /^\d+,\d\d.€$/.test(line)))
  })
})

test('SC-86: il primo giorno le tessere ci sono già tutte, a zero e senza segno, e non c’è un altro giorno da guardare', async () => {
  await inFinance(async (page) => {
    assert.equal(await day(page), 'Soldi di oggi, lunedì')
    assert.deepEqual(await money(page), { Incassi: 0, 'Merce comprata': 0, Costruzioni: 0, Trasporto: 0, 'Soldi di oggi': 0 })
    assert.deepEqual((await lines(part(page, 'Conto'))).filter((_, i) => i % 2 === 0), Array.from({ length: 5 }, () => '0,00 €'))
    assert.deepEqual([await customers(page), await lines(part(page, 'Vendite perse'))], [[0, 0], ['Vendite perse', '0,00 €', 'Nessuna vendita persa.']])
    assert.equal(await columns(page).count(), 1, 'prima del primo giorno non c’è una colonna da premere')
    for (const name of ['Il giorno prima', 'Il giorno dopo']) assert.equal(await tablet(page).getByRole('button', { name }).count(), 0, name)
  }, 'rules=real&game=first-day')
})

test('SC-86, SC-04, SC-14: «Portami lì» porta al ripiano vuoto, o alla pagina di un prodotto senza ripiano; e si torna al conto dello stesso giorno', async () => {
  await inFinance(async (page) => {
    const go = (product: string): Promise<void> => cause(page, product).getByRole('button', { name: 'Portami lì' }).click(), martedì = 'Soldi di martedì, giorno 9'
    await turn(page, 'Il giorno prima')
    await dayIs(page, 9)
    // la pasta fresca in questo negozio non c'è mai stata
    await go('Pasta fresca')
    const products = anySection(page, 'Prodotti')
    await products.getByRole('heading', { name: 'Pasta fresca' }).waitFor()
    await products.getByRole('button', { name: 'Indietro: Conto' }).click()
    assert.equal(await day(page), martedì)
    await go('Uova')
    // il tablet si chiude, e a destra c'è la scheda del suo frigo
    await tablet(page).waitFor({ state: 'detached' })
    await page.getByRole('region', { name: 'Frigorifero a due porte 2', exact: true }).waitFor()
    await button(page, 'Indietro: Conto').click()
    assert.equal(await day(page), martedì)
    // chiuso e riaperto è ancora lì
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await openFinance(page)
    assert.equal(await day(page), martedì)
  })
})

test('SC-71, SC-127: il tasto 5 apre «Finanze», e l’avviso di mezzanotte il conto del giorno appena finito', async () => {
  await inFinance(async (page) => {
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('5')
    assert.equal(await day(page), 'Soldi di oggi, mercoledì')
    await page.keyboard.press('Escape')
    await page.keyboard.press('n')
    // c'è anche quello di martedì scorso, che nessuno ha letto: il primo è il più recente
    await page.getByRole('region', { name: 'Avvisi', exact: true }).getByRole('button', { name: /^Il conto di martedì è pronto/ }).first().click()
    assert.equal(await day(page), 'Soldi di martedì, giorno 9')
  }, TENTH_DAY)
})
