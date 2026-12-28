// «Registro» (SC-89), dentro il gioco e con i movimenti delle regole vere.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { lines, tablet as anySection } from '../shop-page'
import { cents, inFinance, openFinance, rows, tab, tablet, TENTH_DAY } from './finance-page'

const inLedger = (run: (page: Page) => Promise<void>, how = TENTH_DAY): Promise<void> => inFinance(async (page) => {
  await tab(page, 'Registro').click()
  await tablet(page).getByRole('table').or(tablet(page).getByText('Nessun movimento.')).waitFor()
  await run(page)
}, how)

test('SC-89, SO-29: una riga per movimento dal più recente, con il saldo dopo; dei giorni prima dei sette resta il totale di ogni voce', async () => {
  await inLedger(async (page) => {
    assert.deepEqual(await tablet(page).getByRole('columnheader').allInnerTexts(), ['Giorno', 'Ora', 'Voce', 'Importo', 'Saldo dopo'])
    const all = await rows(page), whole = all.filter(([, hour]) => hour === 'tutto il giorno'), single = all.slice(0, all.length - whole.length)
    // il saldo dell'ultimo movimento è quello che si legge in alto, senza i centesimi; e ogni riga porta a quella sopra
    const [, top] = /^([\d.]+),\d\d €$/.exec(single[0][4]) ?? []
    assert.ok((await lines(tablet(page).locator('header').first())).some((said) => said.startsWith(top)), `in alto non si legge ${top}`)
    single.forEach(([, , what, amount, after], i) => { if (i > 0) assert.equal(cents(single[i - 1][4]) - cents(single[i - 1][3]), cents(after), `${what} ${amount}`) })
    const days = [...new Set(single.map(([day]) => Number(/\d+$/.exec(day)?.[0])))]
    assert.deepEqual(days, days.toSorted((a, b) => b - a), 'i giorni vanno dal più recente')
    assert.deepEqual([days[0], days.at(-1)], [10, 3], 'oggi e i sette giorni prima')
    // l'ordine del nono giorno: 48 bottiglie di latte a 0,60 €, 24 confezioni di uova a 1,85 € e il trasporto di quattro colli, in una riga sola
    assert.deepEqual(single.filter(([, , what]) => what === 'Ordine di merce').map((row) => row.slice(0, 4)), [['Martedì · giorno 9', '10:00', 'Ordine di merce', '−76,70 €']])
    // di un arredo si legge quale
    assert.deepEqual(single.filter(([, , what]) => what.includes(' · ')).map((row) => row.slice(0, 4)), [
      ['Mercoledì · giorno 10', '10:00', 'Arredo · Gondola doppia piccola', '−350,00 €'], ['Mercoledì · giorno 10', '09:00', 'Rimborso · Scaffale a parete piccolo', '45,00 €'],
    ])
    // dei primi due giorni restano solo i totali, senza un'ora né un saldo
    assert.deepEqual(whole.map(([day, , what, , after]) => [day, what, after]), [
      ['Martedì · giorno 2', 'Incassi', ''], ['Lunedì · giorno 1', 'Incassi', ''], ['Lunedì · giorno 1', 'Ordini di merce', ''], ['Lunedì · giorno 1', 'Arredi', ''],
    ])
  })
})

test('SC-89, SC-72, SC-14: si ordina cliccando un titolo, e la terza volta torna com’era; chiuso e riaperto, il registro è ancora in quell’ordine', async () => {
  await inLedger(async (page) => {
    const before = await rows(page), amount = tablet(page).getByRole('columnheader').getByRole('button', { name: 'Importo' })
    const amounts = async (): Promise<number[]> => (await rows(page)).map(([, , , many]) => cents(many)), sorted = before.map(([, , , many]) => cents(many)).toSorted((a, b) => b - a)
    await amount.click()
    assert.deepEqual(await amounts(), sorted)
    await amount.click()
    assert.deepEqual(await amounts(), sorted.toReversed())
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await openFinance(page)
    assert.deepEqual(await amounts(), sorted.toReversed(), 'riaperto')
    await amount.click()
    assert.deepEqual(await rows(page), before)
  })
})

test('SC-89, SO-29: con «Mostra» si guarda un reparto solo, e di ogni movimento la sua parte; il pulsante dice quale, ed Esc chiude l’elenco e non il tablet', async () => {
  await inLedger(async (page) => {
    const item = (name: string): Locator => page.getByRole('menuitemradio', { name, exact: true }), show = (what: string): Locator => tablet(page).getByRole('button', { name: `Mostra: ${what}`, exact: true })
    const all = await rows(page)
    await show('tutto').click()
    await item('Tutto').waitFor()
    assert.deepEqual(await page.getByRole('menuitemradio').allInnerTexts(), ['Tutto', 'Dispensa', 'Banco frigo'])
    await page.keyboard.press('Escape')
    await item('Dispensa').waitFor({ state: 'detached' })
    assert.ok(await tablet(page).isVisible(), 'Esc ha chiuso anche il tablet')
    await show('tutto').click()
    await item('Banco frigo').click()
    await tablet(page).locator('tbody tr').nth(all.length - 1).waitFor({ state: 'detached' })
    const chilled = await rows(page)
    // del latte e delle uova ordinati il nono giorno la merce, senza il trasporto; degli arredi e dei giorni vecchi niente
    assert.deepEqual(chilled.filter(([, , what]) => what !== 'Scontrino').map((row) => row.slice(0, 4)), [['Martedì · giorno 9', '10:00', 'Ordine di merce', '−73,20 €']])
    assert.ok(chilled.length > 1 && chilled.every(([, hour]) => hour !== 'tutto il giorno'))
    // la scelta resta: cambiando pagina, e chiudendo il tablet
    await tab(page, 'Conto').click()
    await page.keyboard.press('Escape')
    await openFinance(page)
    await tab(page, 'Registro').click()
    await show('Banco frigo').click()
    await item('Tutto').click()
    await tablet(page).locator('tbody tr').nth(all.length - 1).waitFor()
    assert.deepEqual(await rows(page), all)
    // con il mouse il pulsante non resta scelto: Spazio ferma il tempo, e non riapre l'elenco
    await item('Tutto').waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement?.closest('button')?.textContent ?? null), null)
  })
})

test('SC-13, SC-04: nel registro il nome di un arredo apre la sua pagina in «Costruisci», e con «‹» si torna al registro', async () => {
  await inLedger(async (page) => {
    await tablet(page).getByRole('button', { name: 'Gondola doppia piccola', exact: true }).click()
    const build = anySection(page, 'Costruisci')
    await build.getByRole('heading', { name: 'Gondola doppia piccola' }).waitFor()
    await build.getByRole('button', { name: 'Indietro: Registro' }).click()
    await tablet(page).getByRole('table', { name: 'Registro' }).waitFor()
  })
})

test('SC-89: senza movimenti il registro lo dice, e non c’è niente da scegliere', async () => {
  await inLedger(async (page) => {
    await tablet(page).getByText('Nessun movimento.', { exact: true }).waitFor()
    assert.equal(await tablet(page).getByRole('button', { name: /^Mostra/ }).count(), 0)
  }, 'rules=real&game=first-day')
})
