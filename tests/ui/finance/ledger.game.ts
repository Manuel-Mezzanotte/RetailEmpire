// «Registro», in /dev/finance?page=ledger: nel tablet vero, con gli esempi delle regole finte. Il codice della regola (SC-89) entra nei nomi
// quando la pagina si apre dal gioco, con i movimenti delle regole vere.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../../setup/browser'
import { button, tablet as anySection } from '../shop-page'

const tablet = (page: Page): Locator => anySection(page, 'Impostazioni')
const inLedger = (run: (page: Page) => Promise<void>, show = 'full'): Promise<void> => withPage(`/dev/finance?page=ledger&show=${show}`, async (page) => {
  await button(page, 'Impostazioni').click()
  await tablet(page).waitFor()
  await run(page)
})
/** Le righe della tabella, dalla prima, senza i titoli: tutte insieme, perché sono centinaia. */
const rows = async (page: Page): Promise<string[][]> => {
  await tablet(page).getByRole('row').nth(1).waitFor()
  return tablet(page).locator('tbody tr').evaluateAll((all) => all.map((row) => [...row.children].map((cell) => (cell.textContent ?? '').replaceAll('\u00a0', ' ').replaceAll('\u2060', ''))))
}

test('il registro: una riga per movimento dal più recente, con il saldo dopo; dei giorni più vecchi resta il totale di ogni voce', async () => {
  await inLedger(async (page) => {
    assert.deepEqual(await tablet(page).getByRole('columnheader').allInnerTexts(), ['Giorno', 'Ora', 'Voce', 'Importo', 'Saldo dopo'])
    const all = await rows(page), today = all.filter(([day]) => day === 'Sabato · giorno 34')
    // il saldo dell'ultimo movimento è quello che si legge in alto
    assert.equal(all[0][4], '36.480,00 €')
    // l'ordine di stamattina: è costato merce e trasporto insieme
    assert.deepEqual(today.find(([, , what]) => what === 'Ordine di merce')?.slice(0, 4), ['Sabato · giorno 34', '08:40', 'Ordine di merce', '−210,10 €'])
    // di un arredo si legge quale
    assert.deepEqual(all.filter(([day, , what]) => day === 'Giovedì · giorno 32' && what.includes('·')).map(([, hour, what, amount]) => [hour, what, amount]), [
      ['15:06', 'Arredo · Gondola doppia piccola', '−350,00 €'], ['15:05', 'Rimborso · Scaffale a parete piccolo', '45,00 €'],
    ])
    // il giorno 26 non ha più le sue righe: solo i totali, senza un'ora né un saldo
    assert.deepEqual(all.filter(([day]) => day === 'Venerdì · giorno 26'), [['Venerdì · giorno 26', 'tutto il giorno', 'Incassi', '98,80 €', ''], ['Venerdì · giorno 26', 'tutto il giorno', 'Ordini di merce', '−70,40 €', '']])
    assert.equal(all.at(-1)?.[0], 'Lunedì · giorno 1')
  })
})

test('il registro si ordina cliccando un titolo, e la terza volta torna com’era', async () => {
  await inLedger(async (page) => {
    const before = await rows(page), amount = tablet(page).getByRole('columnheader').getByRole('button', { name: 'Importo' })
    await amount.click()
    assert.equal((await rows(page))[0][3], '98,80 €')
    await amount.click()
    assert.equal((await rows(page))[0][3], '−1.250,00 €')
    await amount.click()
    assert.deepEqual(await rows(page), before)
  })
})

test('con «Mostra» si guarda un reparto solo: il pulsante dice quale, ed Esc chiude l’elenco e non il tablet', async () => {
  await inLedger(async (page) => {
    const asked = (wanted: string): Promise<void> => page.getByTestId('asked').getByText(wanted, { exact: true }).waitFor(), item = (name: string): Locator => page.getByRole('menuitemradio', { name, exact: true })
    await tablet(page).getByRole('button', { name: 'Mostra: tutto' }).click()
    await item('Tutto').waitFor()
    assert.deepEqual(await page.getByRole('menuitemradio').allInnerTexts(), ['Tutto', 'Dispensa', 'Banco frigo'])
    await page.keyboard.press('Escape')
    await item('Dispensa').waitFor({ state: 'detached' })
    assert.ok(await tablet(page).isVisible(), 'Esc ha chiuso anche il tablet')
    await tablet(page).getByRole('button', { name: 'Mostra: tutto' }).click()
    await item('Banco frigo').click()
    await asked('dept-chilled')
    await tablet(page).getByRole('button', { name: 'Mostra: Banco frigo' }).click()
    await item('Tutto').click()
    await asked('tutto')
    // con il mouse il pulsante non resta scelto: Spazio ferma il tempo, e non riapre l'elenco
    await item('Tutto').waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement?.closest('button')?.textContent ?? null), null)
  })
})

test('un registro vuoto lo dice, e non c’è niente da scegliere', async () => {
  await inLedger(async (page) => {
    await tablet(page).getByText('Nessun movimento.', { exact: true }).waitFor()
    assert.equal(await tablet(page).getByRole('button', { name: /^Mostra/ }).count(), 0)
  }, 'empty')
})
