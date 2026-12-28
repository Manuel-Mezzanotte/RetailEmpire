// «Conto» (SC-86), dentro il gioco e con i conti delle regole vere. Le righe piene, scritte a mano, sono quelle dell'esempio finto.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { button, lines, tablet as anySection } from '../shop-page'
import { cents, inFinance, openFinance, rows, tab, tablet, TENTH_DAY } from './finance-page'

const part = (page: Page, name: string): Promise<string[]> => lines(tablet(page).getByRole('region', { name, exact: true }))
const title = (page: Page) => tablet(page).getByRole('heading', { level: 2 })
const day = async (page: Page): Promise<string> => (await lines(title(page))).join('')
const turn = async (page: Page, name: 'Il giorno prima' | 'Il giorno dopo', to: RegExp): Promise<void> => {
  await tablet(page).getByRole('button', { name, exact: true }).click()
  await title(page).getByText(to).waitFor()
}
/** Le sei righe dei soldi, in centesimi. */
const money = async (page: Page): Promise<Record<string, number>> => {
  const [, ...said] = await part(page, 'Conto')
  assert.deepEqual(said.filter((_, i) => i % 2 === 0), ['Incassi', 'Merce venduta', 'Margine lordo', 'Buste', 'Trasporto', 'Utile'])
  return Object.fromEntries(said.flatMap((name, i) => (i % 2 === 0 ? [[name, cents(said[i + 1])]] : [])))
}

test('SC-86: il conto di un giorno: le righe dagli incassi all’utile, con il segno, e accanto chi ha comprato, chi no e perché', async () => {
  await inFinance(async (page) => {
    assert.equal(await day(page), 'Venerdì · giorno 33')
    assert.deepEqual(await part(page, 'Conto'), [
      'Conto', 'Incassi', '98,80 €', 'Merce venduta', '−50,60 €', 'Margine lordo', '48,20 €', 'Buste', '−2,00 €', 'Trasporto', '−3,00 €', 'Utile', '43,20 €',
    ])
    // i motivi, con chi è uscito perché si chiudeva, fanno gli undici di sopra
    assert.deepEqual(await part(page, 'Clienti'), [
      'Clienti', 'Scontrini', '40', 'Usciti senza comprare', '11',
      'Latte fresco', 'Portami lì', 'Prodotto mancante · 5 clienti · 14,20 € persi', 'Riso', 'Portami lì', 'Prezzo troppo alto · 3 clienti · 9,00 € persi',
      'Pasta fresca', 'Portami lì', 'Prodotto mancante · 2 clienti · 7,80 € persi',
      'Il negozio chiudeva · 1 cliente',
    ])
  }, 'show=full')
})

test('SC-86, SO-34: si gira con ‹ e › fra i giorni della partita; quello di oggi porta «finora», e in ognuno i conti tornano con il registro', async () => {
  await inFinance(async (page) => {
    // il tempo è fermo finché non lo si fa partire: niente cambia sotto gli occhi
    await tab(page, 'Registro').click()
    const ledger = await rows(page), names: string[] = []
    await tab(page, 'Conto').click()
    for (let number = 10; number >= 1; number--) {
      if (number < 10) await turn(page, 'Il giorno prima', new RegExp(`giorno ${number}$`))
      names.push(await day(page))
      const is = await money(page), [, , receipts, , without, ...why] = await part(page, 'Clienti')
      const mine = ledger.filter(([when]) => when.endsWith(`giorno ${number}`)), sales = mine.filter(([, , what]) => what === 'Scontrino' || what === 'Incassi')
      assert.equal(is.Incassi, sales.reduce((sum, [, , , amount]) => sum + cents(amount), 0), `gli incassi del giorno ${number}`)
      assert.equal(is['Margine lordo'], is.Incassi + is['Merce venduta'], `il margine del giorno ${number}`)
      assert.equal(is.Utile, is['Margine lordo'] + is.Buste + is.Trasporto, `l’utile del giorno ${number}`)
      // una busta da 5 centesimi per scontrino; del trasporto si paga nel giorno dell'ordine, qui il nono: 1,50 € e quattro colli
      assert.deepEqual([is.Buste, is.Trasporto], [0 - 5 * Number(receipts), number === 9 ? -350 : 0], `buste e trasporto del giorno ${number}`)
      if (number > 2) assert.equal(Number(receipts), sales.length, `gli scontrini del giorno ${number}`)
      const counts = why.flatMap((line) => / · (\d+) client[ei](?: · [\d.,]+ € persi)?$/.exec(line)?.slice(1) ?? []).map(Number)
      assert.equal(counts.reduce((sum, some) => sum + some, 0), Number(without), `chi non ha comprato il giorno ${number}`)
    }
    assert.deepEqual([names[0], names[1], names[9]], ['Mercoledì · giorno 10, finora', 'Martedì · giorno 9', 'Lunedì · giorno 1'])
    assert.equal(await tablet(page).getByRole('button', { name: 'Il giorno prima' }).count(), 0, 'prima del primo giorno non c’è niente')
    for (let number = 2; number <= 10; number++) await turn(page, 'Il giorno dopo', number === 10 ? /giorno 10, finora$/ : new RegExp(`giorno ${number}$`))
    assert.equal(await tablet(page).getByRole('button', { name: 'Il giorno dopo' }).count(), 0, 'dopo oggi non c’è niente')
  })
})

test('SC-86, CL-99: cliccando una causa si apre la fotografia dell’ultimo caso, e ricliccandola si chiude; finché non la si apre non c’è niente in più', async () => {
  await inFinance(async (page) => {
    const why = (product: string): Locator => tablet(page).getByRole('listitem').filter({ hasText: product })
    const click = (product: string): Promise<void> => why(product).getByRole('button', { name: /^Pr.* · \d+ clienti/ }).click()
    // com'era il frigo alle 18:12, e che cosa faceva chi gioca
    await click('Latte fresco')
    assert.deepEqual((await lines(why('Latte fresco'))).slice(3), [
      'L’ultimo caso, alle 18:12', 'Ripiano vuoto: Frigorifero a due porte 1, terzo ripiano a sinistra.', 'In magazzino 24 pezzi, allo scarico 0.', 'Stavi servendo: Cassa 1.',
    ])
    await click('Riso')
    assert.deepEqual((await lines(why('Riso'))).slice(3), ['L’ultimo caso, alle 11:05', 'Costava 3,00 €: avrebbe pagato fino a 2,80 €.'])
    await click('Pasta fresca')
    assert.deepEqual((await lines(why('Pasta fresca'))).slice(3), [
      'L’ultimo caso, alle 16:40', 'Non aveva un ripiano in sala.', 'In magazzino 0 pezzi, allo scarico 0.', 'Non stavi facendo niente.',
    ])
    await click('Latte fresco')
    assert.deepEqual(await lines(why('Latte fresco')), ['Latte fresco', 'Portami lì', 'Prodotto mancante · 5 clienti · 14,20 € persi'])
  }, 'show=full')
})

test('SC-86, CL-99: con le regole vere la fotografia c’è per i giorni recenti; di quelli più vecchi resta la riga, che non si apre', async () => {
  await inFinance(async (page) => {
    const opens = (): Promise<number> => tablet(page).getByRole('listitem').locator('button[aria-expanded]').count()
    await turn(page, 'Il giorno prima', /giorno 9$/)
    assert.ok(await opens() > 0, 'il giorno 9 ha delle cause con la fotografia')
    const first = tablet(page).getByRole('listitem').locator('button[aria-expanded]').first()
    await first.click()
    await tablet(page).getByText(/^L’ultimo caso, alle \d\d:\d\d$/).waitFor()
    // girando il giorno la fotografia si chiude: è di un altro conto
    await turn(page, 'Il giorno prima', /giorno 8$/)
    assert.equal(await tablet(page).getByText(/^L’ultimo caso/).count(), 0)
    // il giorno 3 è di sette giorni fa, il 2 di otto: le cause ci sono ancora, con la cifra
    for (let number = 7; number >= 3; number--) await turn(page, 'Il giorno prima', new RegExp(`giorno ${number}$`))
    assert.ok(await opens() > 0, 'il giorno 3 ha ancora la fotografia')
    await turn(page, 'Il giorno prima', /giorno 2$/)
    assert.deepEqual([await opens(), await tablet(page).getByRole('listitem').filter({ hasText: /client[ei] · .+ persi/ }).count() > 0], [0, true])
  })
})

test('SC-86: il primo giorno c’è scritto «finora», le righe ci sono già tutte e non c’è un altro giorno da guardare', async () => {
  await inFinance(async (page) => {
    assert.equal(await day(page), 'Lunedì · giorno 1, finora')
    assert.deepEqual(Object.values(await money(page)), [0, 0, 0, 0, 0, 0])
    assert.deepEqual(await part(page, 'Clienti'), ['Clienti', 'Scontrini', '0', 'Usciti senza comprare', '0'])
    for (const name of ['Il giorno prima', 'Il giorno dopo']) assert.equal(await tablet(page).getByRole('button', { name }).count(), 0, name)
  }, 'rules=real&game=first-day')
})

test('SC-86, SC-04, SC-14: «Portami lì» porta al ripiano vuoto, o alla pagina di un prodotto senza ripiano; e si torna al conto dello stesso giorno', async () => {
  await inFinance(async (page) => {
    const go = (product: string): Promise<void> => tablet(page).getByRole('listitem').filter({ hasText: product }).getByRole('button', { name: 'Portami lì' }).click()
    await turn(page, 'Il giorno prima', /giorno 9$/)
    // la pasta fresca in questo negozio non c'è mai stata
    await go('Pasta fresca')
    const products = anySection(page, 'Prodotti')
    await products.getByRole('heading', { name: 'Pasta fresca' }).waitFor()
    await products.getByRole('button', { name: 'Indietro: Conto' }).click()
    assert.equal(await day(page), 'Martedì · giorno 9')
    await go('Uova')
    // il tablet si chiude, e a destra c'è la scheda del suo frigo
    await tablet(page).waitFor({ state: 'detached' })
    await page.getByRole('region', { name: 'Frigorifero a due porte 2', exact: true }).waitFor()
    await button(page, 'Indietro: Conto').click()
    assert.equal(await day(page), 'Martedì · giorno 9')
    // chiuso e riaperto è ancora lì
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await openFinance(page)
    assert.equal(await day(page), 'Martedì · giorno 9')
  })
})

test('SC-71, SC-127: il tasto 5 apre «Finanze», e l’avviso di mezzanotte il conto del giorno appena finito', async () => {
  await inFinance(async (page) => {
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('5')
    assert.equal(await day(page), 'Mercoledì · giorno 10, finora')
    await page.keyboard.press('Escape')
    await page.keyboard.press('n')
    // c'è anche quello di martedì scorso, che nessuno ha letto: il primo è il più recente
    await page.getByRole('region', { name: 'Avvisi', exact: true }).getByRole('button', { name: /^Il conto di martedì è pronto/ }).first().click()
    assert.equal(await day(page), 'Martedì · giorno 9')
  }, TENTH_DAY)
})
