// «Registro» (SC-89), dentro il gioco e con i movimenti delle regole vere.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { whereStill } from '../looking'
import { lines, tablet as anySection } from '../shop-page'
import { cents, inFinance, openFinance, rows, sum, tab, tablet, TENTH_DAY, totals, type Row } from './finance-page'

const inLedger = (run: (page: Page) => Promise<void>, how = TENTH_DAY): Promise<void> => inFinance(async (page) => {
  await tab(page, 'Registro').click()
  await tablet(page).getByText('Entrate di oggi', { exact: true }).waitFor()
  await run(page)
}, how)
const isReceipts = ({ name }: Row): boolean => /^\d+ scontrin[oi]$/.test(name)
const isWhole = ({ note }: Row): boolean => note === 'tutto il giorno'
const short = ({ day, hour, name, note, amount }: Row): string => [day, hour, name, note, amount].filter(Boolean).join(' | ')

test('SC-89, SO-29: i movimenti sono sotto il nome del loro giorno, dal più recente, con il saldo dopo; dei giorni prima dei sette resta il totale di ogni voce', async () => {
  await inLedger(async (page) => {
    const all = await rows(page), whole = all.filter(isWhole), single = all.slice(0, all.length - whole.length)
    assert.deepEqual([...new Set(all.map(({ day }) => day))], [
      'Oggi, mercoledì', 'Martedì', 'Sabato', 'Venerdì', 'Giovedì', 'Mercoledì · giorno 3', 'Martedì · giorno 2', 'Lunedì · giorno 1',
    ])
    // il saldo dell'ultimo movimento è quello che si legge in alto, senza i centesimi; e ogni riga porta a quella sopra
    const [, top] = /^resta ([\d.]+),\d\d €$/.exec(single[0].left) ?? []
    assert.ok((await lines(tablet(page).locator('header').first())).some((said) => said.startsWith(top)), `in alto non si legge ${top}`)
    single.forEach((row, i) => { if (i > 0) assert.equal(cents(single[i - 1].left) - cents(single[i - 1].amount), cents(row.left), short(row)) })
    // l'ordine del nono giorno: 48 bottiglie di latte a 0,60 €, 24 confezioni di uova a 1,85 € e il trasporto di quattro colli, in una riga sola;
    // e di un arredo si legge quale, e se lo si è comprato o venduto
    assert.deepEqual(single.filter((row) => !isReceipts(row)).map(short), [
      'Oggi, mercoledì | 10:00 | Gondola doppia piccola | hai comprato | −350,00 €', 'Oggi, mercoledì | 09:00 | Scaffale a parete piccolo | hai venduto | +45,00 €',
      'Martedì | 10:00 | Ordine | 2 prodotti, 4 colli | −76,70 €',
    ])
    // dei primi due giorni restano solo i totali, senza un'ora né un saldo
    assert.deepEqual(whole.map(({ day, name, hour, left }) => [day, name, hour, left]), [
      ['Martedì · giorno 2', 'Incassi', '', ''], ['Lunedì · giorno 1', 'Incassi', '', ''], ['Lunedì · giorno 1', 'Ordini di merce', '', ''], ['Lunedì · giorno 1', 'Arredi', '', ''],
    ])
  })
})

test('SC-89: gli scontrini uno dopo l’altro stanno in una riga sola con la loro somma, e cliccandola si leggono uno per uno', async () => {
  await inLedger(async (page) => {
    const receipts = (await rows(page)).filter(isReceipts), many = receipts.filter(({ inside }) => inside.length > 0)
    assert.ok(many.length >= 4 && many.some(({ inside }) => inside.length >= 20), receipts.map(short).join('\n'))
    for (const row of receipts) {
      const { name, inside, hour, note, amount, left } = row, last = inside.at(-1)
      if (!last) { assert.deepEqual([name, note], ['1 scontrino', ''], short(row)); continue }
      assert.deepEqual([name, note, hour, left], [`${inside.length} scontrini`, `dalle ${last[0]}`, inside[0][0], inside[0][2]], short(row))
      assert.equal(sum(inside.map(([, one]) => cents(one))), cents(amount), short(row))
      // dentro, ognuno porta al saldo di quello dopo
      inside.forEach(([, one, after], i) => { if (i + 1 < inside.length) assert.equal(cents(after) - cents(one), cents(inside[i + 1][2]), `${short(row)}, ${i}`) })
    }
    // con la tastiera: Invio apre e richiude, e la riga resta dov'è
    const first = tablet(page).locator('li > button[aria-expanded]').first(), inside = tablet(page).getByRole('list', { name: /scontrini$/ })
    await first.focus()
    const before = await whereStill(first)
    await page.keyboard.press('Enter')
    await inside.waitFor()
    assert.deepEqual(await whereStill(first), before)
    await page.keyboard.press('Enter')
    await inside.waitFor({ state: 'detached' })
  })
})

test('SC-89: in alto, le entrate e le uscite di oggi con la loro differenza; accanto a ogni altro giorno, le sue: sono le somme delle righe di sotto', async () => {
  await inLedger(async (page) => {
    const all = await rows(page), sides = (day: string): number[] => {
      const amounts = all.filter((row) => row.day === day).map(({ amount }) => cents(amount))
      return [sum(amounts.filter((one) => one > 0)), sum(amounts.filter((one) => one < 0))]
    }
    // 45 € dello scaffale e gli scontrini di oggi; i 350 € della gondola
    const [into, out] = sides('Oggi, mercoledì')
    assert.ok(into > 4_500 && out === -35_000, `${into} e ${out}`)
    assert.deepEqual((await totals(page)).map(cents), [into, out, into + out])
    const days = await tablet(page).locator('section[aria-label]').evaluateAll((found) => found.slice(1).map((one) => [one.getAttribute('aria-label') ?? '', ...[...one.querySelectorAll('header > :not(h3)')].map(({ textContent }) => textContent ?? '')]))
    assert.equal(days.length, 7)
    // dove non è uscito niente, l'uscita non si scrive
    for (const [day, ...said] of days) assert.deepEqual(said.map(cents), sides(day.replaceAll('\u00a0', ' ')).filter((one) => one !== 0), day)
  })
})

test('SC-89, SO-29: con «Mostra» si guarda un reparto solo, e di ogni movimento la sua parte; il pulsante e le cifre in alto dicono quale, ed Esc chiude l’elenco e non il tablet', async () => {
  await inLedger(async (page) => {
    const item = (name: string): Locator => page.getByRole('menuitemradio', { name, exact: true }), show = (name: string): Locator => tablet(page).getByRole('button', { name, exact: true }), top = tablet(page).locator('dl').first()
    const all = await rows(page), tall = await whereStill(top)
    await show('Mostra tutto').click()
    await item('Tutto').waitFor()
    assert.deepEqual(await page.getByRole('menuitemradio').allInnerTexts(), ['Tutto', 'Dispensa', 'Banco frigo'])
    await page.keyboard.press('Escape')
    await item('Dispensa').waitFor({ state: 'detached' })
    assert.ok(await tablet(page).isVisible(), 'Esc ha chiuso anche il tablet')
    await show('Mostra tutto').click()
    await item('Banco frigo').click()
    await tablet(page).getByText('Gondola doppia piccola').waitFor({ state: 'detached' })
    const chilled = await rows(page)
    // del latte e delle uova ordinati il nono giorno la merce, senza il trasporto; degli arredi e dei giorni vecchi niente
    assert.deepEqual(chilled.filter((row) => !isReceipts(row)).map(short), ['Martedì | 10:00 | Ordine | 2 prodotti, 4 colli | −73,20 €'])
    assert.ok(chilled.length > 1 && !chilled.some(isWhole))
    // le cifre in alto adesso sono solo del reparto, e lo dicono; niente si sposta sotto il mouse
    assert.deepEqual((await lines(top)).filter((said) => !said.includes('€')), ['Entrate di oggi', 'Banco frigo', 'Uscite di oggi', 'Banco frigo', 'Differenza', 'Banco frigo'])
    const today = sum(chilled.filter(({ day }) => day.startsWith('Oggi')).map(({ amount }) => cents(amount)))
    assert.deepEqual((await totals(page)).map(cents), [today, 0, today])
    assert.deepEqual(await whereStill(top), tall)
    // la scelta resta: cambiando pagina, e chiudendo il tablet
    await tab(page, 'Conto').click()
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await openFinance(page)
    await tab(page, 'Registro').click()
    await show('Mostra: Banco frigo').click()
    await item('Tutto').click()
    await tablet(page).getByText('Gondola doppia piccola').waitFor()
    assert.deepEqual(await rows(page), all)
    // con il mouse il pulsante non resta scelto: Spazio ferma il tempo, e non riapre l'elenco
    await item('Tutto').waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement?.closest('button')?.textContent ?? null), null)
  })
})

test('SC-14, SC-71: chiuso e riaperto, il registro è ancora al punto in cui lo si era lasciato', async () => {
  await inLedger(async (page) => {
    const box = tablet(page).locator('section[aria-label]').first().locator('xpath=ancestor::*[contains(@class, "scrolls")][1]'), down = (): Promise<number> => box.evaluate((node) => Math.round(node.scrollTop))
    await tablet(page).getByRole('heading', { name: 'Oggi, mercoledì' }).hover()
    await page.mouse.wheel(0, 300)
    await page.waitForFunction((node) => node?.scrollTop === 300, await box.elementHandle())
    const at = (await whereStill(tablet(page).getByRole('heading', { name: 'Venerdì', exact: true }))).y, scrolled = await down()
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await openFinance(page)
    assert.deepEqual([(await whereStill(tablet(page).getByRole('heading', { name: 'Venerdì', exact: true }))).y, await down()], [at, scrolled])
  })
})

test('SC-13, SC-04: nel registro il nome di un arredo apre la sua pagina in «Costruisci», e con «‹» si torna al registro', async () => {
  await inLedger(async (page) => {
    await tablet(page).getByRole('button', { name: 'Gondola doppia piccola', exact: true }).click()
    const build = anySection(page, 'Costruisci')
    await build.getByRole('heading', { name: 'Gondola doppia piccola' }).waitFor()
    await build.getByRole('button', { name: 'Indietro: Registro' }).click()
    await tablet(page).getByText('Entrate di oggi', { exact: true }).waitFor()
  })
})

test('SC-89: senza movimenti il registro lo dice, e non c’è niente da scegliere', async () => {
  await inLedger(async (page) => {
    await tablet(page).getByText('Nessun movimento.', { exact: true }).waitFor()
    assert.deepEqual([await totals(page), await tablet(page).getByRole('button', { name: /^Mostra/ }).count()], [['0,00 €', '0,00 €', '0,00 €'], 0])
  }, 'rules=real&game=first-day')
})
