// I pezzi di muro: da «Strutture» o dalla barra in basso, uno per clic (capitolo 8, SC-44). Con le regole vere, sulla mappa piatta.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { getStructure } from '@/catalog'
import { format } from '@/text'
import { resize, where } from './looking'
import { balance, button, cell, inShop, lines, tablet } from './shop-page'

/** Quanto costa un pezzo, dal catalogo: qui si prova la barra, non il listino. In centesimi. */
const cost = (piece: string): number => getStructure(`structure-${piece}`).price
/** Una cifra com'è scritta sullo schermo. */
const said = (cents: number): string => format.it.money(cents).replaceAll('\u00a0', ' ')
const START = 150_000, WINDOW = cost('window'), SMALL = cost('wall-with-window')
/** Una partita nuova: 1.500 €, e muri pieni tutto intorno. */
const NEW = 'rules=real&game=new'
const bar = (page: Page): Locator => page.getByRole('list', { name: 'I pezzi di muro' }).locator('..')
const pieces = (page: Page): Locator => bar(page).getByRole('list').getByRole('button')
const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')
/** La facciata: il bordo sotto la riga 11, dove finisce la sala. */
async function front(page: Page, col: number): Promise<{ x: number; y: number }> {
  const { x, y } = cell(col, 11.5)
  await page.mouse.move(x + 3, y + 3)
  await page.mouse.move(x, y)
  return { x, y }
}
/** Apre «Costruisci › Strutture» e prende in mano un pezzo. */
async function take(page: Page, name: string): Promise<void> {
  await button(page, 'Costruisci').click()
  await tablet(page).getByRole('button', { name: 'Strutture', exact: true }).click()
  await tablet(page).getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) }).getByRole('button', { name: 'Metti' }).click()
  await tablet(page).waitFor({ state: 'detached' })
  await pieces(page).nth(4).waitFor()
}
const says = async (page: Page, text: string): Promise<void> => { await bar(page).getByText(text, { exact: true }).waitFor({ timeout: 5_000 }) }

test('SC-73: «Strutture» ha i cinque pezzi di muro, con quanto sono larghi e il prezzo, e «Dipingi», che è gratis; in «Tutto» vengono dopo gli arredi', async () => {
  await inShop(async (page) => {
    await button(page, 'Costruisci').click()
    const boxes = tablet(page).getByRole('listitem'), all = async (): Promise<string[][]> => Promise.all((await boxes.all()).map(lines))
    const wanted = [
      ['Muro', '1 casella', 'Gratis', 'Metti'], ['Muro con finestra', '1 casella', said(SMALL), 'Metti'], ['Muro con finestra grande', '2 caselle', said(cost('wall-with-large-window')), 'Metti'],
      ['Vetrata nel muro esterno', '1 casella', said(WINDOW), 'Metti'], ['Ingresso o portone', '2 caselle', said(cost('door')), 'Metti'],
      ['Pareti e pavimenti', '26 colori', 'Gratis', 'Dipingi'],
    ]
    await boxes.filter({ hasText: 'Pareti e pavimenti' }).waitFor()
    const everything = await all()
    assert.deepEqual(everything.slice(-wanted.length), wanted)
    // gli arredi: si comprano, o si legge quanto manca
    assert.ok(everything.slice(0, -wanted.length).every((one) => one.at(-1) === 'Compra' || one.at(-2) === 'ti mancano'))
    await tablet(page).getByRole('button', { name: 'Strutture', exact: true }).click()
    await boxes.nth(wanted.length).waitFor({ state: 'detached' })
    assert.deepEqual(await all(), wanted)
  }, NEW)
})

test('SC-44: un pezzo per clic, e resta in mano: la barra dice quanto costa e quanto resta, che cosa copre, quanti se ne sono messi e quanto si è speso', async () => {
  await inShop(async (page) => {
    await take(page, 'Vetrata nel muro esterno')
    assert.deepEqual(await pieces(page).evaluateAll((all) => all.map((one) => `${one.getAttribute('aria-label')?.replaceAll('\u00a0', ' ')}${one.getAttribute('aria-pressed') === 'true' ? ' in mano' : ''}`)), [
      'Muro, Gratis', `Muro con finestra, ${said(SMALL)}`, `Muro con finestra grande, ${said(cost('wall-with-large-window'))}`,
      `Vetrata nel muro esterno, ${said(WINDOW)} in mano`, `Ingresso o portone, ${said(cost('door'))}`,
    ])
    await says(page, `${said(WINDOW)}, restano ${said(START - WINDOW)}`)
    for (const [col, count] of [[4, 1], [5, 2]] as const) {
      const { x, y } = await front(page, col)
      await says(page, 'Al posto di: Muro, non torna niente')
      await page.mouse.click(x, y)
      await balance(page, said(START - count * WINDOW))
      await says(page, `${count === 1 ? 'Messo 1 pezzo' : 'Messi 2 pezzi'}, spesi ${said(count * WINDOW)}`)
    }
    // si cambia pezzo da qui, senza il tablet, e il conto va avanti. Sulla vetrata appena messa si paga la differenza con ciò che torna
    await pieces(page).nth(1).click()
    const { x, y } = await front(page, 5), instead = bar(page).getByText(/^Al posto di: Vetrata nel muro esterno, tornano /)
    const back = Number((await instead.innerText()).match(/(\d+)\s€$/)?.[1]) * 100, left = START - 2 * WINDOW - SMALL + back
    assert.ok(back > 0 && back < WINDOW, `tornano ${back} centesimi`)
    await says(page, `${said(SMALL)}, restano ${said(left)}`)
    await page.mouse.click(x, y)
    await balance(page, said(left))
    // «spesi» è ciò che è uscito dal saldo, non il prezzo pieno (SO-14)
    await says(page, `Messi 3 pezzi, spesi ${said(START - left)}`)
    assert.equal(await tablet(page).count(), 0)
    // uno largo due può coprirne due diversi: si leggono tutti e due, e se i nomi non ci stanno quanti sono
    await pieces(page).nth(2).click()
    for (const [col, covered] of [[3, 'Vetrata nel muro esterno e Muro, tornano '], [4, 'Vetrata nel muro esterno e Muro con finestra, tornano '], [3, '2 pezzi, tornano ']] as const) {
      if (covered.startsWith('2')) {
        // una finestra grande, accanto una vetrata, e sopra tutte e due un ingresso
        const grand = await front(page, 4)
        await page.mouse.click(grand.x, grand.y)
        await bar(page).getByText(/^Messi 4 pezzi/).waitFor()
        await pieces(page).nth(3).click()
        const glass = await front(page, 3)
        await page.mouse.click(glass.x, glass.y)
        await bar(page).getByText(/^Messi 5 pezzi/).waitFor()
        await pieces(page).nth(4).click()
      }
      await front(page, col)
      const line = bar(page).getByText(`Al posto di: ${covered}`)
      await line.waitFor({ timeout: 5_000 })
      assert.ok(await line.evaluate((one) => one.getBoundingClientRect().right <= one.parentElement!.getBoundingClientRect().right), covered)
    }
    // finito, si ricomincia da zero
    await page.keyboard.press('Escape')
    await bar(page).waitFor({ state: 'detached' })
    await take(page, 'Muro')
    assert.equal(await bar(page).getByText(/^Mess/).count(), 0)
  }, NEW)
})

test('SC-73, SO-65: un pezzo di muro che costa più di quanto si ha dice quanto manca, e «Metti» non c’è; quello gratis si prende', async () => {
  await inShop(async (page) => {
    await button(page, 'Costruisci').click()
    await tablet(page).getByRole('button', { name: 'Strutture' }).click()
    const piece = (name: string): Locator => tablet(page).getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })
    await piece('Ingresso o portone').getByText('ti mancano').waitFor()
    assert.deepEqual(await lines(piece('Ingresso o portone')), ['Ingresso o portone', '2 caselle', said(cost('door')), 'ti mancano', said(cost('door') - 10_000)])
    assert.equal(await piece('Muro').getByRole('button', { name: 'Metti' }).count(), 1)
  }, 'rules=real&game=first-furniture')
})

test('SC-44: nella finestra più piccola la barra non copre i comandi della vista, e mentre si costruisce i pezzi e i tasti restano dove sono', async () => {
  await inShop(async (page) => {
    await take(page, 'Vetrata nel muro esterno')
    const { x, y } = await front(page, 5), still = (): Promise<unknown> => Promise.all([pieces(page).first(), pieces(page).nth(4), button(page, 'Esc Basta')].map(where)), before = await still()
    await says(page, 'Al posto di: Muro, non torna niente')
    await page.mouse.click(x, y)
    await says(page, `Messo 1 pezzo, spesi ${said(WINDOW)}`)
    await pieces(page).nth(2).click()
    assert.deepEqual(await still(), before)
    await resize(page, { width: 1152, height: 620 })
    const whole = await where(bar(page)), view = await where(button(page, 'Muri').locator('..'))
    assert.ok(whole.x > view.x + view.width && whole.x + whole.width < 1152, JSON.stringify({ whole, view }))
  }, NEW)
})

test('CO-21: prima del clic si legge anche se un lavoro chiude una via, quanto tornerebbe e quanto resta; e cliccando lo stesso non succede niente', async () => {
  await inShop(async (page) => {
    await take(page, 'Muro')
    // il portone del retro, sotto la riga 6: murato, la merce non passa più
    const { x, y } = cell(16, 6.5)
    await page.mouse.move(x + 3, y + 3)
    await page.mouse.move(x, y)
    await beside(page).getByText('Chiude la strada verso lo scarico', { exact: true }).waitFor()
    await says(page, 'Al posto di: Ingresso o portone, non torna niente')
    await page.mouse.click(x, y)
    assert.equal(await bar(page).getByText(/^Mess/).count(), 0)
    // accanto, dove si può, la stessa sagoma non ha niente da ridire
    await front(page, 5)
    await beside(page).getByText('Chiude la strada verso lo scarico', { exact: true }).waitFor({ state: 'detached' })
    await balance(page, said(START))
  }, NEW)
})

test('SC-E11: il primo giorno si mette una vetrata, e il pezzo resta in mano; demolendola torna ciò che dice la domanda', async () => {
  await inShop(async (page) => {
    await balance(page, said(START))
    await take(page, 'Vetrata nel muro esterno')
    const { x, y } = await front(page, 4)
    await page.mouse.click(x, y)
    await balance(page, said(START - WINDOW))
    assert.equal(await pieces(page).nth(3).getAttribute('aria-pressed'), 'true')
    await page.keyboard.press('Escape')
    await bar(page).waitFor({ state: 'detached' })
    await page.mouse.click(x, y)
    await button(page, 'Demolisci').click()
    const back = Number((await page.getByText(/^Ti torna.*€$/).innerText()).match(/(\d+)\s€$/)?.[1]) * 100
    await page.getByRole('region', { name: 'Vetrata nel muro esterno' }).getByRole('button', { name: 'Demolisci' }).click()
    await balance(page, said(START - WINDOW + back))
  }, NEW)
})
