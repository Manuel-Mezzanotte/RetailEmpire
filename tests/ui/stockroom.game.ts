// Gli ordini inviati e il magazzino, nel tablet (capitolo 8, SC-79, SC-80), e la tabella degli ordini (SC-72).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { resize, where, whereStill } from './looking'
import { add, departments, inOrder, pages, tablet, tiles } from './products-page'
import { balance, button, lines, open, tablet as anySection, withShopPage } from './shop-page'

const goTo = (page: Page, name: 'Ordina' | 'Magazzino'): Promise<void> => pages(page).getByRole('button', { name }).click()
const sent = (page: Page): Locator => departments(page).getByRole('button', { name: /^Ordini inviati/ })
/** Ordina un collo di ogni prodotto, e paga. Lo stesso nome due volte sono due colli. */
async function order(page: Page, products: readonly string[]): Promise<void> {
  for (const name of products) await add(page, name)
  await button(page, 'Guarda e paga').click()
  await tablet(page).getByRole('button', { name: /^Paga/ }).click()
  await tablet(page).getByRole('table', { name: 'Ordini inviati' }).waitFor()
}
/** Le righe della tabella, senza i titoli: ogni casella con le sue scritte in fila. La prima volta si aspetta che le regole rispondano. */
async function rows(page: Page): Promise<string[][]> {
  await tablet(page).getByRole('cell').first().waitFor()
  return Promise.all((await tablet(page).locator('tbody tr').all()).map(async (row) => Promise.all((await row.getByRole('cell').all()).map(async (cell) => (await lines(cell)).join(', ')))))
}
/** Le tessere del magazzino, una per prodotto: il nome, e i pezzi in magazzino, allo scarico e in viaggio. */
async function goods(page: Page): Promise<string[][]> {
  await tiles(page).first().waitFor()
  return Promise.all((await tiles(page).all()).map(lines))
}
const some = (name: string, stockroom: string, dock: string, coming: string): string[] => [name, stockroom, 'magazzino', dock, 'scarico', coming, 'in viaggio']

test('SC-70: in alto ci sono le pagine della sezione aperta, e si vede quale si guarda; il carrello e gli ordini inviati sono dentro «Ordina»', async () => {
  await inOrder(async (page) => {
    const lit = async () => pages(page).locator('[aria-current]').allInnerTexts()
    assert.deepEqual([await pages(page).getByRole('button').allInnerTexts(), await lit()], [['Ordina', 'Magazzino', 'Prezzi'], ['Ordina']])
    await goTo(page, 'Magazzino')
    await tiles(page).first().waitFor()
    assert.deepEqual(await lit(), ['Magazzino'])
    await goTo(page, 'Ordina')
    await sent(page).click()
    await tablet(page).getByText('Nessun ordine in viaggio.').waitFor()
    assert.deepEqual([await lit(), await sent(page).getAttribute('aria-current')], [['Ordina'], 'page'])
    // in Costruisci, allo stesso posto, ci sono le categorie
    await tablet(page).getByRole('button', { name: 'Costruisci' }).click()
    await anySection(page).getByRole('listitem').first().waitFor()
    assert.equal(await page.getByRole('navigation', { name: 'Pagine' }).count(), 0)
  })
})

test('SC-79: una riga per consegna, dalla prima che arriva, con i prodotti e i loro colli, l’ora e quanto manca', async () => {
  await inOrder(async (page) => {
    await sent(page).click()
    await tablet(page).getByRole('cell').first().waitFor()
    assert.deepEqual(await tablet(page).getByRole('columnheader').allInnerTexts(), ['Che cosa arriva', 'Arriva', 'Quanto manca'])
    assert.deepEqual(await rows(page), [['Riso · 1 collo', '09:50', '1 ora e 10 minuti'], ['Spaghetti · 1 collo, Penne · 1 collo', '10:40', '2 ore']])
    // cliccando il titolo di una colonna le righe si ordinano, la seconda volta al contrario, la terza tornano com'erano; le colonne non si spostano (SC-72)
    const title = tablet(page).getByRole('columnheader', { name: 'Quanto manca' }), columns = async () => Promise.all((await tablet(page).getByRole('columnheader').all()).map(where)), before = await columns()
    for (const [sort, first] of [['descending', 'Spaghetti'], ['ascending', 'Riso'], [null, 'Riso']] as const) {
      await title.getByRole('button').click()
      const [[top]] = await rows(page)
      assert.deepEqual([await title.getAttribute('aria-sort'), top.startsWith(first), await columns()], [sort, true, before], `${sort}: ${top}`)
    }
  }, 'show=full')
  // e con le regole vere: pagato, si vede subito
  await inOrder(async (page) => {
    await order(page, ['Spaghetti', 'Spaghetti', 'Sale', 'Buste di carta'])
    assert.deepEqual([await sent(page).innerText(), await sent(page).getAttribute('aria-current')], ['Ordini inviati 1', 'page'])
    assert.deepEqual(await rows(page), [['Spaghetti · 2 colli, Sale · 1 collo, Buste di carta · 1 collo', '09:00', '2 ore']])
    // il tempo che manca scende mentre lo si legge
    await page.keyboard.press('Space')
    await tablet(page).getByRole('cell', { name: '1 ora e 59 minuti' }).waitFor()
  }, 'rules=real&game=full-plan')
})

test('SC-80: in alto quanto posto resta, contando ciò che è in viaggio; sotto, una tessera per prodotto con dove sono i suoi pezzi, e in fondo le buste', async () => {
  await inOrder(async (page) => {
    await goTo(page, 'Magazzino')
    await tablet(page).getByText('Libero il 66%', { exact: true }).waitFor()
    const before = [['Spaghetti', '60'], ['Penne', '72'], ['Riso', '40'], ['Farina', '36'], ['Zucchero', '48'], ['Sale', '60'], ['Olio d’oliva', '24']]
    assert.deepEqual(await goods(page), before.map(([name, units]) => some(name, units, '0', '0')))
    await button(page, 'Che cosa vuol dire: Posto libero').click()
    await page.getByText('La merce in viaggio conta come già arrivata.').waitFor()
    await page.keyboard.press('Escape')
    await goTo(page, 'Ordina')
    await order(page, ['Spaghetti', 'Spaghetti', 'Penne', 'Riso', 'Sale', 'Buste di carta', 'Latte fresco'])
    await goTo(page, 'Magazzino')
    const coming: Readonly<Record<string, string>> = { Spaghetti: '40', Penne: '24', Riso: '10', Sale: '20' }
    assert.deepEqual(await goods(page), [...before.map(([name, units]) => some(name, units, '0', coming[name] ?? '0')), some('Latte fresco', '0', '0', '24'), some('Buste di carta', '0', '0', '100')])
    // 194 pezzi in viaggio occupano altri dieci punti su cento, circa
    const left = Number(/^Libero il (\d+)%$/.exec((await tablet(page).getByText(/^Libero /).innerText()).replaceAll('\u00a0', ' '))?.[1])
    assert.ok(left < 58 && left > 50, `${left}%`)
    // ogni tessera apre la pagina del suo prodotto (SC-84), e con «‹» si torna qui
    await tablet(page).getByRole('button', { name: /^Riso/ }).click()
    await tablet(page).getByRole('heading', { level: 2, name: 'Riso', exact: true }).waitFor()
    await button(page, 'Indietro: Magazzino').click()
    await tablet(page).getByText(/^Libero /).waitFor()
  }, 'rules=real&game=full-plan')
})

test('SC-11: senza ordini e senza merce si legge che cosa ci sarà, e un pulsante solo porta a «Ordina»; senza uno scaffale nel retro lo si legge in alto', async () => {
  await inOrder(async (page) => {
    await sent(page).click()
    assert.equal(await sent(page).innerText(), 'Ordini inviati')
    await tablet(page).getByText('Nessun ordine in viaggio.').waitFor()
    await button(page, 'Ordina merce').click()
    await button(page, 'Aggiungi Spaghetti').waitFor()
    await goTo(page, 'Magazzino')
    await tablet(page).getByText('Qui vedrai la merce che non è in sala.').waitFor()
    await tablet(page).getByText('Nel retro non c’è ancora uno scaffale: la merce resta allo scarico.').waitFor()
    // niente scaffali: niente posto da contare, e niente da guardare in «Scaffali»
    assert.deepEqual([await tablet(page).getByText(/^Libero /).count(), await tablet(page).getByRole('group', { name: 'Che cosa si vede' }).count()], [0, 0])
    await button(page, 'Ordina merce').click()
    await button(page, 'Aggiungi Spaghetti').waitFor()
  }, 'rules=real&game=new')
})

/** Otto prodotti della Dispensa e cinque freschi: il magazzino non sta più in una pagina. */
const MANY = ['Spaghetti', 'Penne', 'Riso', 'Farina', 'Zucchero', 'Sale', 'Aceto', 'Polenta', 'Latte fresco', 'Latte senza lattosio', 'Yogurt', 'Burro', 'Panna']

test('SC-72, SC-14: il magazzino scorre sotto la sua testata ferma, con l’ultima fila tagliata; e passando da un’altra pagina, o chiuso e riaperto, è dov’era', async () => {
  await inOrder(async (page) => {
    await order(page, MANY)
    await goTo(page, 'Magazzino')
    const room = tablet(page).getByText(/^Libero /), first = tiles(page).first()
    await first.waitFor()
    // si capisce che continua: due tessere cominciano dentro ciò che si vede, e finiscono fuori
    for (const size of [{ width: 1280, height: 720 }, { width: 1152, height: 620 }]) {
      await resize(page, size)
      assert.equal(await first.evaluate((node) => {
        const end = (node.closest('.scrolls') as HTMLElement).getBoundingClientRect().bottom
        return [...(node.parentElement?.children ?? [])].filter((one) => one.getBoundingClientRect().top < end - 10 && one.getBoundingClientRect().bottom > end + 1).length
      }), 2, `a ${size.width} × ${size.height} nessuna fila è tagliata`)
    }
    const head = await where(room), at = await where(first)
    await first.hover()
    await page.mouse.wheel(0, 130)
    await page.waitForFunction(() => document.querySelector('[role=dialog] .scrolls')?.scrollTop === 130)
    const scrolled = await whereStill(first)
    assert.deepEqual([scrolled.y, await where(room)], [at.y - 130, head])
    const stillThere = async (how: string): Promise<void> => {
      await first.waitFor()
      assert.deepEqual(await whereStill(first), scrolled, how)
    }
    await goTo(page, 'Ordina')
    await button(page, 'Aggiungi Spaghetti').waitFor()
    await goTo(page, 'Magazzino')
    await stillThere('passando da «Ordina»')
    await page.keyboard.press('Escape')
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('2')
    await whereStill(tablet(page))
    await stillThere('chiuso e riaperto')
    await balance(page, '2.259,20 €')
  })
})

test('SC-129, SC-80: l’avviso che passa non copre quanto posto resta nel magazzino, né la sua ⓘ, né le due viste', async () => {
  await withShopPage('/dev/ui/shop?show=full', async (page) => {
    // il tempo della pagina sta fermo: la riga non se ne va mentre la si guarda
    await page.clock.install()
    await open(page)
    await page.mouse.move(700, 500)
    await page.keyboard.press('2')
    await whereStill(tablet(page))
    await goTo(page, 'Magazzino')
    const line = page.locator('[role=status] > div'), room = tablet(page).getByText(/^Libero /)
    await Promise.all([line.waitFor(), room.waitFor()])
    for (const name of ['Prodotti', 'Scaffali']) {
      const views = tablet(page).getByRole('group', { name: 'Che cosa si vede' }).getByRole('button', { name })
      await views.click()
      for (const size of [{ width: 1152, height: 620 }, { width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
        await resize(page, size)
        const said = await whereStill(line), all = await Promise.all([views, room, room.locator('xpath=following::button[1]')].map(where)), [view, left, info] = all
        assert.ok(view.x + view.width <= said.x && said.x + said.width <= left.x && left.x < info.x, `${name}, a ${size.width} × ${size.height}: ${JSON.stringify({ said, all })}`)
      }
    }
  })
})
