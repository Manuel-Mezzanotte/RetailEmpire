// Gli ordini inviati e il magazzino, nel tablet (capitolo 8, SC-79, SC-80), e la tabella degli ordini (SC-72).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { resize, where, whereStill } from './looking'
import { add, inOrder, pages, sent, tablet, tiles } from './products-page'
import { balance, button, lines, tablet as anySection } from './shop-page'

const goTo = (page: Page, name: 'Ordina' | 'Magazzino'): Promise<void> => pages(page).getByRole('button', { name }).click()
/** Ordina un collo di ogni prodotto, e paga. Lo stesso nome due volte sono due colli. */
async function order(page: Page, products: readonly string[]): Promise<void> {
  for (const name of products) await add(page, name)
  await button(page, 'Guarda e paga').click()
  await tablet(page).getByRole('button', { name: /^Paga/ }).click()
  await tablet(page).getByRole('list', { name: 'Ordini inviati' }).waitFor()
}
/** Le consegne, una per camion, con le loro scritte in fila. La prima volta si aspetta che le regole rispondano. */
async function trucks(page: Page): Promise<string[][]> {
  const all = tablet(page).getByRole('list', { name: 'Ordini inviati' }).locator('> li')
  await all.first().waitFor()
  return Promise.all((await all.all()).map(lines))
}
/** Le tessere del magazzino, una per prodotto: il nome, i pezzi in magazzino, allo scarico e in viaggio, e quanti moduli ha. */
async function goods(page: Page): Promise<string[][]> {
  await tiles(page).first().waitFor()
  return Promise.all((await tiles(page).all()).map(lines))
}
const some = (name: string, stockroom: string, dock: string, coming: string): string[] => [name, stockroom, 'magazzino', dock, 'scarico', coming, 'in viaggio', 'Nessun modulo', 'Assegna']
/** Un prodotto da riordinare: quanti pezzi ci sono in tutto, e quanti ne servono (SC-80, ME-70). */
const short = (name: string, units: string, needed: string): string[] => [name, units, 'Nessun modulo', `Ordina ${needed}`]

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
    assert.deepEqual([await lit(), await tablet(page).getByRole('heading', { name: 'Ordini inviati' }).count()], [['Ordina'], 1])
    // in Costruisci, allo stesso posto, ci sono le categorie
    await tablet(page).getByRole('button', { name: 'Costruisci' }).click()
    await anySection(page).getByRole('listitem').first().waitFor()
    assert.equal(await page.getByRole('navigation', { name: 'Pagine' }).count(), 0)
  })
})

test('SC-79: un camion per consegna, dal primo che arriva, con l’ora, quanto manca, i colli e i prodotti; più è vicino e più è avanti sulla strada', async () => {
  await inOrder(async (page) => {
    await sent(page).click()
    assert.deepEqual(await trucks(page), [['11:10', 'tra 1 ora e 10 minuti', '1 collo', 'Riso', '10 pezzi'], ['12:00', 'tra 2 ore', '2 colli', 'Spaghetti', '20 pezzi', 'Penne', '24 pezzi']])
    const [near, far] = await Promise.all((await tablet(page).locator('[style*="truck-side"]').all()).map(where))
    assert.ok(near.x > far.x + 5, `${near.x} e ${far.x}`)
  }, 'show=full')
  // e con le regole vere: pagato, si vede subito
  await inOrder(async (page) => {
    await order(page, ['Spaghetti', 'Spaghetti', 'Sale', 'Buste di carta'])
    assert.deepEqual(await trucks(page), [['09:00', 'tra 2 ore', '4 colli', 'Spaghetti', '40 pezzi', 'Sale', '20 pezzi', 'Buste di carta', '100 pezzi']])
    await page.keyboard.press('Space')
    await tablet(page).getByText('tra 1 ora e 59 minuti', { exact: true }).waitFor()
    // il camion scorre: in due secondi, che sono due minuti, va avanti a ogni fotogramma di meno di un punto, e non torna mai indietro
    const moves = async (seconds: number): Promise<number[]> => {
      const at = await tablet(page).locator('[style*="truck-side"]').evaluate(async (truck, seconds) => {
        const seen: number[] = [], start = performance.now()
        while (performance.now() - start < seconds * 1000) {
          await new Promise((next) => { requestAnimationFrame(next) })
          seen.push(truck.getBoundingClientRect().x)
        }
        return seen
      }, seconds)
      return at.slice(1).map((x, index) => x - at[index])
    }
    const going = await moves(2), still = going.filter((step) => step === 0).length, sum = going.reduce((all, step) => all + step, 0)
    assert.ok(going.length > 30 && Math.min(...going) >= 0 && Math.max(...going) < 1 && still < going.length / 10 && sum > 5, JSON.stringify({ frames: going.length, still, least: Math.min(...going), most: Math.max(...going), sum }))
    // in pausa finisce il quinto di secondo che la vista ha da parte, e poi sta fermo
    await page.keyboard.press('Space')
    await page.waitForTimeout(500)
    assert.deepEqual((await moves(0.5)).filter((step) => step !== 0), [])
    // chi parte dopo sta più indietro
    await goTo(page, 'Ordina')
    assert.deepEqual(await lines(sent(page)), ['Ordini inviati', '1'])
    await order(page, ['Farina'])
    await tablet(page).locator('[style*="truck-side"]').nth(1).waitFor()
    const [near, far] = await Promise.all((await tablet(page).locator('[style*="truck-side"]').all()).map(where))
    assert.ok(near.x > far.x + 5, `${near.x} e ${far.x}`)
  }, 'rules=real&game=full-plan')
})

test('SC-80: in alto quanto posto resta, contando ciò che è in viaggio; sotto, una tessera per prodotto con dove sono i suoi pezzi, e in fondo le buste', async () => {
  await inOrder(async (page) => {
    await goTo(page, 'Magazzino')
    await tablet(page).getByText('Libero il 66%', { exact: true }).waitFor()
    const before = [['Spaghetti', '60'], ['Penne', '72'], ['Riso', '40'], ['Farina', '36'], ['Zucchero', '48'], ['Sale', '60'], ['Olio d’oliva', '24']]
    const missing = [short('Burro', '0', '20'), short('Mozzarella', '6', '12')]
    assert.deepEqual(await goods(page), [...missing, ...before.map(([name, units]) => some(name, units, '0', '0'))])
    await tablet(page).getByRole('button', { name: /^Che cosa vuol dire: .*modul/ }).click()
    await page.getByText('I prodotti senza un modulo usano a turno quelli liberi.').waitFor()
    await page.keyboard.press('Escape')
    await goTo(page, 'Ordina')
    await order(page, ['Spaghetti', 'Spaghetti', 'Penne', 'Riso', 'Sale', 'Buste di carta', 'Latte fresco'])
    await goTo(page, 'Magazzino')
    const coming: Readonly<Record<string, string>> = { Spaghetti: '40', Penne: '24', Riso: '10', Sale: '20' }
    assert.deepEqual(await goods(page), [...missing, ...before.map(([name, units]) => some(name, units, '0', coming[name] ?? '0')), some('Latte fresco', '0', '0', '24'), some('Buste di carta', '0', '0', '100').slice(0, 7)])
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
    assert.equal(await sent(page).innerText(), 'Ordini inviati')
    await sent(page).click()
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
