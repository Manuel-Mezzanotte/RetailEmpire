// Chi è abituato ai doppi clic li fa anche sui pulsanti. Su «Compra» il tablet si chiude al primo, e il secondo cade sul negozio che c'era sotto.
// Deciso dal direttore: con un arredo in mano un clic compra solo se il puntatore si è già mosso sul negozio di almeno 10 punti, o se è passato
// mezzo secondo da quando lo si è preso.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { where, whereStill } from './looking'
import { balance, button, close, open, tablet, withShopPage } from './shop-page'

const SHELF = 'Scaffale a parete piccolo'

/** Segna dove e quando si preme il mouse. È un testo e non una funzione: vedi ./what-runs.ts. */
const LISTEN = `(() => {
  window.__presses = []
  addEventListener('pointerdown', ({ timeStamp, target }) => window.__presses.push([timeStamp, target.closest('button')?.innerText.trim() ?? target.tagName]), true)
})()`

/**
 * Preme «Compra», si sposta di `moved` punti e preme ancora: due clic in fretta, uno sul pulsante e uno sul negozio lì sotto. Fra i due deve
 * passare meno di mezzo secondo: se il computer è occupato e ne passa di più, il secondo compra a ragione, e si rifà da capo.
 */
async function pressTwice(page: Page, name: string, moved = 0): Promise<void> {
  for (let again = 0; again < 6; again++) {
    await button(page, 'Costruisci').click()
    const buy = tablet(page).getByRole('listitem').filter({ has: button(page, name) }).getByRole('button', { name: 'Compra' })
    // il tablet si apre con un movimento: `hover` aspetta che sia fermo
    await buy.hover()
    const { x, y, width, height } = (await buy.boundingBox())!, middle = { x: x + width / 2, y: y + height / 2 }
    await page.evaluate('window.__presses.length = 0')
    await page.mouse.click(middle.x, middle.y)
    if (moved) await page.mouse.move(middle.x + moved, middle.y)
    await page.mouse.click(middle.x + moved, middle.y)
    const presses = await page.evaluate('window.__presses') as [time: number, where: string][]
    assert.equal(presses.length, 2)
    const [[first, on], [second, under]] = presses
    if (on === 'Compra' && under === 'CANVAS' && second - first < 400) return
    await close(page)
    await open(page)
  }
  assert.fail('fra due clic passa sempre quasi mezzo secondo: qui la prova non vale niente')
}
/** Dopo un momento il saldo è ancora quello, e l'arredo è in mano: nella barra si può annullare. */
async function stillInHand(page: Page, wanted: string, what: string): Promise<void> {
  await page.waitForTimeout(600)
  await balance(page, wanted).catch(() => assert.fail(`${what}: comprato senza averlo posato`))
  await button(page, 'Esc Annulla').waitFor()
}
const withNewShop = (run: (page: Page) => Promise<void>): Promise<void> => withShopPage('/dev/ui/shop?rules=real&world=real&game=new', async (page) => {
  await page.evaluate(LISTEN)
  await open(page)
  await balance(page, '1.500 €')
  await run(page)
})

test('CO-42: un doppio clic su «Compra» prende in mano l’arredo e basta; dopo mezzo secondo, anche a mano ferma, un clic lo compra', async () => {
  await withNewShop(async (page) => {
    await pressTwice(page, SHELF)
    await stillInHand(page, '1.500 €', SHELF)
    await page.mouse.down()
    await page.mouse.up()
    await balance(page, '1.350 €')
  })
  // il «Compra» di quest'altra sta sopra il retro: lì la sagoma è rossa, e nemmeno il terzo clic compra. Portata in sala sì
  await withNewShop(async (page) => {
    await pressTwice(page, 'Gondola doppia piccola')
    await stillInHand(page, '1.500 €', 'Gondola doppia piccola')
    await page.getByText('Va in sala', { exact: true }).waitFor()
    await page.mouse.down()
    await page.mouse.up()
    await stillInHand(page, '1.500 €', 'dove la sagoma è rossa')
    await page.mouse.move(520, 330, { steps: 3 })
    await page.getByText('Va in sala', { exact: true }).waitFor({ state: 'detached' })
    await page.mouse.down()
    await page.mouse.up()
    await balance(page, '1.150 €')
  })
})
test('CO-42: il secondo clic non preme nemmeno la barra della posa, che è appena comparsa sotto il puntatore: né «Ruota», né «Griglia», né «Annulla»', async () => {
  await withNewShop(async (page) => {
    // nella finestra più piccola la barra sta proprio dove c'erano i «Compra» in basso
    await page.setViewportSize({ width: 1152, height: 620 })
    const buys = tablet(page).getByRole('button', { name: 'Compra', exact: true }), bar = button(page, 'Esc Annulla').locator('../..'), met = new Set<string>()
    for (let which = 0, many = 1, again = 0; which < many; which++) {
      await button(page, 'Costruisci').click()
      const buy = buys.nth(which)
      await buy.waitFor()
      // a tablet fermo: su ciò che si muove `hover` farebbe scorrere l'elenco da sé, e il pulsante non sarebbe più sopra la barra
      await whereStill(tablet(page))
      many = await buys.count()
      // in basso, e vicino al bordo sinistro del pulsante: lì sotto compaiono i tasti. Sono su due righe, e una volta si guarda l'una e una
      // volta l'altra, che è 46 punti più su
      await buy.evaluate((node, more) => {
        node.scrollIntoView({ block: 'end' })
        node.closest('.scrolls')?.scrollBy(0, more)
      }, Math.floor(which / 4) % 2 ? 46 : 0)
      const { x, y, height } = await where(buy), left = [x + 8, y + height / 2] as const
      await page.mouse.move(...left)
      await page.evaluate('window.__presses.length = 0')
      await page.mouse.click(...left)
      // la barra compare dopo 50 millesimi: il secondo clic di una mano normale la trova già lì. Larga com'è lo è solo quando le regole
      // hanno detto quanto resta: prima è più stretta, e «Griglia» non è ancora sotto il puntatore
      await bar.getByText(/^(Arriva tra|È pronto)/).waitFor()
      met.add(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.innerText.replace(/\s+/g, ' ') ?? 'altro', left))
      const grid = await button(page, 'G Griglia').getAttribute('aria-pressed')
      // solo il secondo: `click` con `clickCount` ne farebbe prima un altro, che conta uno
      await page.mouse.down({ clickCount: 2 })
      await page.mouse.up({ clickCount: 2 })
      const [first, second] = await page.evaluate('window.__presses.map(([time]) => time)') as [number, number]
      if (second - first > 400) {
        // il computer è occupato, e un secondo clic così tardi compra a ragione: si rifà con lo stesso «Compra»
        assert.ok(++again < 6, 'fra due clic passa sempre quasi mezzo secondo: qui la prova non vale niente')
        await close(page)
        await open(page)
        which--
        continue
      }
      await stillInHand(page, '1.500 €', `«Compra» numero ${which + 1}`)
      assert.equal(await button(page, 'G Griglia').getAttribute('aria-pressed'), grid)
      await page.keyboard.press('Escape')
    }
    // se nessuno di loro finisce sopra un tasto, la prova non prova niente
    assert.deepEqual([...met].sort(), ['Esc Annulla', 'G Griglia', 'R Ruota', 'altro'], 'sotto i «Compra» dovevano esserci tutti i tasti della barra')
  })
})
test('CO-42: una mano che trema fra i due clic non compra, e chi porta l’arredo sul negozio e clicca subito sì', async () => {
  await withNewShop(async (page) => {
    await pressTwice(page, SHELF, 6)
    await stillInHand(page, '1.500 €', 'spostandosi di 6 punti')
    await page.keyboard.press('Escape')
    await pressTwice(page, SHELF, 30)
    await balance(page, '1.350 €')
  })
})
