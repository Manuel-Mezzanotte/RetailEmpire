// Gli ordini inviati e il magazzino, nel tablet (capitolo 8, SC-79, SC-80), e le tabelle (SC-72).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, where, whereStill } from './looking'
import { balance, button, inShop, lines, tablet as anySection } from './shop-page'

const tablet = (page: Page): Locator => anySection(page, 'Prodotti')
const goTo = (page: Page, name: 'Ordina' | 'Magazzino'): Promise<void> => tablet(page).getByRole('navigation', { name: 'Pagine' }).getByRole('button', { name }).click()
const sent = (page: Page): Locator => tablet(page).getByRole('button', { name: /^Ordini inviati/ })
const inProducts = (run: (page: Page) => Promise<void>, how = ''): Promise<void> => inShop(async (page) => {
  await button(page, 'Prodotti').click()
  await whereStill(tablet(page))
  await run(page)
}, how)
/** Ordina dei colli, da «Ordina», e paga. */
async function order(page: Page, crates: Readonly<Record<string, readonly string[]>>): Promise<void> {
  for (const [group, products] of Object.entries(crates)) {
    await tablet(page).getByRole('navigation', { name: 'Reparti' }).getByRole('button', { name: group, exact: true }).click()
    for (const name of products) await tablet(page).getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) }).getByRole('button', { name: '+1 collo' }).click()
  }
  await tablet(page).getByRole('button', { name: 'Guarda e paga' }).click()
  await tablet(page).getByRole('button', { name: /^Paga/ }).click()
  await tablet(page).getByRole('table', { name: 'Ordini inviati' }).waitFor()
}
/** Le righe di una tabella, senza i titoli: ogni casella con le sue scritte in fila. La prima volta si aspetta che le regole rispondano. */
async function rows(page: Page): Promise<string[][]> {
  await tablet(page).getByRole('cell').first().waitFor()
  return Promise.all((await tablet(page).locator('tbody tr').all()).map(async (row) => Promise.all((await row.getByRole('cell').all()).map(async (cell) => (await lines(cell)).join(', ')))))
}
const names = async (page: Page): Promise<string[]> => (await rows(page)).map(([name]) => name)
const title = (page: Page, name: string): Locator => tablet(page).getByRole('columnheader', { name })

test('SC-70: sotto le sezioni ci sono le pagine di quella aperta, e si vede quale si guarda; il carrello e gli ordini inviati sono dentro «Ordina»', async () => {
  await inProducts(async (page) => {
    const pages = tablet(page).getByRole('navigation', { name: 'Pagine' }), lit = async () => pages.locator('[aria-current]').allInnerTexts()
    await tablet(page).getByRole('listitem').first().waitFor()
    assert.deepEqual([await pages.getByRole('button').allInnerTexts(), await lit()], [['Ordina', 'Magazzino', 'Prezzi'], ['Ordina']])
    await goTo(page, 'Magazzino')
    await tablet(page).getByRole('table', { name: 'Magazzino' }).waitFor()
    assert.deepEqual(await lit(), ['Magazzino'])
    await goTo(page, 'Ordina')
    await sent(page).click()
    await tablet(page).getByText('Nessun ordine in viaggio.').waitFor()
    assert.deepEqual(await lit(), ['Ordina'])
    // Costruisci ha una pagina sola: la riga non c'è
    await tablet(page).getByRole('button', { name: 'Costruisci' }).click()
    await anySection(page).getByRole('listitem').first().waitFor()
    assert.equal(await page.getByRole('navigation', { name: 'Pagine' }).count(), 0)
  })
})

test('SC-79: una riga per consegna, dalla prima che arriva, con i prodotti e i loro colli, l’ora e quanto manca', async () => {
  await inProducts(async (page) => {
    await sent(page).click()
    await tablet(page).getByRole('cell').first().waitFor()
    assert.deepEqual(await tablet(page).getByRole('columnheader').allInnerTexts(), ['Che cosa arriva', 'Arriva', 'Quanto manca'])
    assert.deepEqual(await rows(page), [['Riso · 1 collo', '09:50', '1 ora e 10 minuti'], ['Spaghetti · 1 collo, Penne · 1 collo', '10:40', '2 ore']])
  }, 'show=full')
  // e con le regole vere: pagato, si vede subito
  await inProducts(async (page) => {
    await order(page, { Dispensa: ['Spaghetti', 'Spaghetti', 'Sale'], Materiali: ['Buste di carta'] })
    assert.deepEqual([await lines(sent(page)), await sent(page).getAttribute('aria-current')], [['Ordini inviati', '1'], 'true'])
    assert.deepEqual(await rows(page), [['Spaghetti · 2 colli, Sale · 1 collo, Buste di carta · 1 collo', '09:00', '2 ore']])
    // il tempo che manca scende mentre lo si legge
    await page.keyboard.press('Space')
    await tablet(page).getByRole('cell', { name: '1 ora e 59 minuti' }).waitFor()
  }, 'rules=real&game=full-plan')
})

test('SC-80: in alto quanto posto resta, contando ciò che è in viaggio; sotto, una riga per prodotto con dove sono i suoi pezzi, e in fondo le buste', async () => {
  await inProducts(async (page) => {
    await goTo(page, 'Magazzino')
    await tablet(page).getByText('Posto libero: 66%', { exact: true }).waitFor()
    assert.deepEqual(await tablet(page).getByRole('columnheader').allInnerTexts(), ['Prodotto', 'In magazzino', 'Allo scarico', 'In viaggio'])
    const before = [['Spaghetti', '60', '0', '0'], ['Penne', '72', '0', '0'], ['Riso', '40', '0', '0'], ['Farina', '36', '0', '0'], ['Zucchero', '48', '0', '0'], ['Sale', '60', '0', '0'], ['Olio d’oliva', '24', '0', '0']]
    assert.deepEqual(await rows(page), before)
    await tablet(page).getByRole('button', { name: 'Che cosa vuol dire: Posto libero' }).hover()
    await page.getByText('La merce in viaggio conta come già arrivata.').waitFor()
    await goTo(page, 'Ordina')
    await order(page, { Dispensa: ['Spaghetti', 'Spaghetti', 'Penne', 'Riso', 'Sale'], Materiali: ['Buste di carta'], 'Banco frigo': ['Latte fresco'] })
    await goTo(page, 'Magazzino')
    const coming: Readonly<Record<string, string>> = { Spaghetti: '40', Penne: '24', Riso: '10', Sale: '20' }
    assert.deepEqual(await rows(page), [...before.map(([name, ...units]) => [name, ...units.slice(0, 2), coming[name] ?? '0']), ['Latte fresco', '0', '0', '24'], ['Buste di carta', '0', '0', '100']])
    const [, left] = /^Posto libero: (\d+)%$/.exec((await tablet(page).getByText(/^Posto libero/).innerText()).replaceAll('\u00a0', ' ')) ?? []
    assert.ok(Number(left) < 58 && Number(left) > 50, `${left}%`)
  }, 'rules=real&game=full-plan')
})

test('SC-11: senza ordini e senza merce si legge che cosa ci sarà, e un pulsante solo porta a «Ordina»; senza uno scaffale nel retro lo si legge in alto', async () => {
  await inProducts(async (page) => {
    await sent(page).click()
    assert.deepEqual(await lines(sent(page)), ['Ordini inviati'])
    await tablet(page).getByText('Nessun ordine in viaggio.').waitFor()
    await button(page, 'Ordina merce').click()
    await tablet(page).getByRole('listitem').first().waitFor()
    await goTo(page, 'Magazzino')
    await tablet(page).getByText('Qui vedrai la merce che non è in sala.').waitFor()
    await tablet(page).getByText('Nel retro non c’è ancora uno scaffale: la merce resta allo scarico.').waitFor()
    assert.equal(await tablet(page).getByText(/^Posto libero/).count(), 0)
    await button(page, 'Ordina merce').click()
    await tablet(page).getByRole('listitem').first().waitFor()
  }, 'rules=real&game=new')
})

/** Tutti i prodotti della Dispensa e cinque freschi: il magazzino non sta più in una pagina. */
const MANY = {
  Dispensa: ['Spaghetti', 'Penne', 'Riso', 'Farina', 'Zucchero', 'Sale', 'Olio d’oliva', 'Aceto'],
  'Banco frigo': ['Latte fresco', 'Latte senza lattosio', 'Yogurt', 'Burro', 'Panna'],
}

test('SC-72: cliccando il titolo di una colonna la tabella si ordina, la seconda volta al contrario, la terza torna com’era; le colonne non si spostano', async () => {
  await inProducts(async (page) => {
    await order(page, MANY)
    await goTo(page, 'Magazzino')
    const usual = await names(page), columns = async () => Promise.all((await tablet(page).getByRole('columnheader').all()).map(where)), before = await columns()
    const click = async (name: string): Promise<string | null> => {
      await title(page, name).getByRole('button').click()
      assert.deepEqual(await columns(), before)
      return title(page, name).getAttribute('aria-sort')
    }
    // le parole dalla A, i numeri dal più grande
    assert.equal(await click('Prodotto'), 'ascending')
    assert.deepEqual(await names(page), usual.toSorted((a, b) => a.localeCompare(b, 'it')))
    assert.equal(await click('Prodotto'), 'descending')
    assert.deepEqual(await names(page), usual.toSorted((a, b) => b.localeCompare(a, 'it')))
    assert.equal(await click('Prodotto'), null)
    assert.deepEqual(await names(page), usual)
    assert.equal(await click('In magazzino'), 'descending')
    assert.deepEqual((await rows(page)).slice(0, 3).map(([, units]) => units), ['72', '60', '60'])
    assert.equal(await click('In magazzino'), 'ascending')
    assert.deepEqual((await rows(page)).at(-1)?.[0], 'Penne')
    // un'altra colonna ricomincia da capo
    assert.deepEqual([await click('In viaggio'), await title(page, 'In magazzino').getAttribute('aria-sort')], ['descending', null])
  })
})

test('SC-72, SC-14: scorrendo la prima riga resta ferma; e chiuso, riaperto, o passando da un’altra pagina, il magazzino è dov’era', async () => {
  await inProducts(async (page) => {
    await order(page, MANY)
    await resize(page, { width: 1152, height: 620 })
    await goTo(page, 'Magazzino')
    await title(page, 'In viaggio').getByRole('button').click()
    const head = await where(title(page, 'Prodotto')), first = tablet(page).getByRole('cell').first(), at = await where(first)
    await page.mouse.move(600, 400)
    await page.mouse.wheel(0, 130)
    await page.waitForFunction((top) => (document.querySelector('td')?.getBoundingClientRect().top ?? top) < top - 60, at.y)
    const scrolled = await whereStill(first)
    assert.deepEqual(await where(title(page, 'Prodotto')), head)
    // la riga che sta passando non si legge né sotto i titoli né appena sopra
    for (const y of [head.y + head.height / 2, head.y - 3]) {
      assert.equal(await page.evaluate(([x, down]) => document.elementFromPoint(x, down)?.closest('th')?.tagName, [head.x + 40, y] as const), 'TH', `a ${y}`)
    }
    const stillThere = async (how: string): Promise<void> => {
      await first.waitFor()
      assert.deepEqual([await whereStill(first), await title(page, 'In viaggio').getAttribute('aria-sort')], [scrolled, 'descending'], how)
    }
    await goTo(page, 'Ordina')
    await tablet(page).getByRole('listitem').first().waitFor()
    await goTo(page, 'Magazzino')
    await stillThere('passando da «Ordina»')
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('2')
    await whereStill(tablet(page))
    await stillThere('chiuso e riaperto')
    await balance(page, '2.219,60 €')
  })
})
