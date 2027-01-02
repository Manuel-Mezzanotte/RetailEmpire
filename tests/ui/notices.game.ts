// Gli avvisi (capitolo 8, SC-124…SC-130): la campana, la finestrella che ne scende, dove porta un clic, la riga di ciò che è appena successo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { furnishedShop } from '../rules/crowds'
import { advance } from '../../src/rules'
import { foundNothing } from '../../src/rules/notices/events'
import { openedBefore } from '../rules/stock'
import { hardToRead, resize, where, whereStill } from './looking'
import { addButton, orderIt } from './products-page'
import { playing } from './real-shop'
import { button, inShop, lines, open, tablet, withShopPage } from './shop-page'
import { card, SMALLEST } from './states'

const bell = (page: Page): Locator => page.getByRole('button', { name: /^Avvisi/ })
const drop = (page: Page): Locator => page.getByRole('region', { name: 'Avvisi' })
/** La riga di ciò che è appena successo. */
const line = (page: Page): Locator => page.locator('[role=status] > div')
/** Manda avanti il negozio finto finché non succede una cosa grave, e lo ferma: alle 10:28 chi sta alla cassa va a prendere il burro. */
async function untilNews(page: Page): Promise<void> {
  await page.keyboard.press('Space')
  await page.clock.runFor(26_000)
  for (let halves = 0; halves < 20 && !await line(page).count(); halves++) await page.clock.runFor(100)
  await page.keyboard.press('Space')
  await line(page).waitFor()
}
/** Che cosa si guarda: «Da sistemare», con quanti sono, o «Tutti». */
const view = (page: Page, name: string): Locator => drop(page).getByRole('group', { name: 'Quali avvisi' }).getByRole('button', { name, exact: true })
/** Le righe della finestrella, ognuna con le sue scritte. */
async function rows(page: Page): Promise<string[][]> {
  const all = drop(page).getByRole('listitem')
  await all.first().waitFor()
  return Promise.all((await all.all()).map(lines))
}

test('SC-124: dalla campana scendono gli avvisi, i più gravi per primi e poi i più recenti: il segno, che cosa succede, che cosa fare e l’ora', async () => {
  await inShop(async (page) => {
    // quanti sono da leggere, e il segno del più grave ancora da sistemare (SC-29, AS-30)
    assert.deepEqual([await lines(bell(page)), await bell(page).getAttribute('title')], [['3', '!'], 'Avvisi: 3 da leggere'])
    await bell(page).dblclick()
    assert.deepEqual(await rows(page), [
      ['!', 'Latte fresco: finito in sala', 'Nel retro ce n’è: rifornisci.', '11:24'],
      ['!', 'Cassa 1: non serve nessuno', '3 clienti aspettano: servi tu.', '11:21'],
      ['!', 'Non c’è posto per questi prodotti', '2 colli sono allo scarico: aggiungi uno scaffale.', '10:40'],
      ['i', 'Sono arrivati 14 colli', '12 sono in magazzino, 2 allo scarico.', '10:40'],
      ['i', 'Il conto di venerdì è pronto', 'Soldi di venerdì: +28,40 €', '00:00'],
    ])
    // in alto, quanti sono da sistemare; quelli che non chiedono niente stanno sotto «Da sapere», e sono più piccoli
    const all = drop(page).getByRole('listitem'), tall = await all.evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height))
    await view(page, 'Da sistemare 3').waitFor()
    assert.deepEqual([await drop(page).getByRole('heading', { name: 'Da sapere' }).count(), await all.count()], [1, 5])
    assert.ok((await where(all.nth(2))).y < (await where(drop(page).getByRole('heading', { name: 'Da sapere' }))).y && Math.max(...tall.slice(3)) < Math.min(...tall.slice(0, 3)), tall.join(' '))
    // quelli da leggere si riconoscono: hanno la prima riga in grassetto
    const heavy = await all.evaluateAll((rows) => rows.map((row) => Math.max(...[...row.querySelectorAll('span, button')].filter((node) => node.children.length === 0 && node.textContent).map((node) => Number(getComputedStyle(node).fontWeight)))))
    assert.deepEqual(heavy.map((weight) => weight >= 600), [true, false, false, true, true])
    // ognuno ha un'immagine di ciò di cui parla: è la prima cosa a sinistra, e non è vuota
    assert.deepEqual(await all.evaluateAll((rows) => rows.map((row) => row.querySelectorAll('canvas, img, svg').length > 0)), [true, true, true, true, true])
    // scende dal suo pulsante
    const { x, y } = await whereStill(drop(page)), from = await where(bell(page))
    assert.ok(Math.abs(x - from.x) <= 4 && y >= from.y + from.height && y <= from.y + from.height + 20, JSON.stringify({ x, y, from }))
    // e si chiude come ogni riquadro, o ricliccando la campana (SC-03)
    for (const close of [() => bell(page).click(), () => page.keyboard.press('Escape'), () => button(page, 'Chiudi').click(), () => page.mouse.click(700, 400)]) {
      await close()
      await drop(page).waitFor({ state: 'detached' })
      await page.keyboard.press('n')
      await drop(page).waitFor()
    }
  }, 'show=full')
  await inShop(async (page) => {
    // senza avvisi resta la campana da sola, e la finestrella lo dice (SC-11)
    assert.deepEqual([await lines(bell(page)), await bell(page).getAttribute('title')], [[], 'Avvisi'])
    await bell(page).click()
    await drop(page).getByText('Nessun avviso.').waitFor()
  }, 'show=empty')
})

test('SC-125: un problema è un avviso solo: se cambia cambia la sua riga; quando passa si chiude da solo, e scrive l’ora', async () => {
  await withShopPage('/dev/ui/shop', async (page) => {
    await page.clock.install()
    await open(page)
    await page.mouse.move(700, 400)
    await page.keyboard.press('n')
    await page.keyboard.press('Space')
    // il negozio finto: alle 10:28 chi sta alla cassa va a prendere il burro, e la fila si allunga finché non torna
    const unserved = async (second: string): Promise<string[]> => {
      await drop(page).getByText(second).waitFor()
      return (await rows(page)).flatMap(([, first, , at = '']) => (first === 'Cassa 1: non serve nessuno' ? [at] : []))
    }
    await page.clock.runFor(30_000)
    const [since = '', ...others] = await unserved('1 cliente aspetta: servi tu.')
    assert.deepEqual([since.slice(0, 4), others], ['10:2', []])
    await page.clock.runFor(8_000)
    assert.deepEqual(await unserved('3 clienti aspettano: servi tu.'), [since])
    // con il burro finito sono due
    await view(page, 'Da sistemare 2').waitFor()
    await page.clock.runFor(9_000)
    await drop(page).getByText('Nessun avviso.').waitFor()
    await view(page, 'Tutti').click()
    const [solved = '', ...more] = await unserved('3 clienti aspettano: servi tu.')
    assert.deepEqual([solved.slice(0, -1), more], [`${since}–10:4`, []])
    // finito, non è più da sistemare: nemmeno il numero lo conta, anche se la sua riga adesso è qui davanti
    await view(page, 'Da sistemare').waitFor()
  })
})

test('SC-126, SC-129, SC-130: ciò che è solo da sapere fa salire il numero e basta; chiusa la finestrella è letto, e si ritrova negli ultimi sette giorni, con l’ora di inizio e quella di fine', async () => {
  await withShopPage('/dev/ui/shop', async (page) => {
    await page.clock.install()
    await open(page)
    // un ordine, e mezz'ora dopo il camion
    await button(page, 'Prodotti').click()
    await addButton(page).first().click()
    await button(page, 'Guarda e paga').click()
    await button(page, /^Paga /).click()
    await tablet(page, 'Prodotti').getByRole('list', { name: 'Ordini inviati' }).waitFor()
    await page.keyboard.press('Space')
    await page.clock.runFor(34_000)
    // un collo che arriva è solo da sapere: fa salire il numero, e sotto la campana non passa niente (SC-129)
    assert.deepEqual([await lines(bell(page)), await line(page).count()], [['2', '!'], 0])
    await page.keyboard.press('Space')
    await page.keyboard.press('n')
    const arrived = (await rows(page)).at(-1) ?? []
    assert.deepEqual(arrived.slice(0, 3), ['i', 'È arrivato 1 collo', 'È in magazzino.'])
    // si è letto ciò che si è visto: prima la finestrella finisce di scendere
    await whereStill(drop(page))
    await page.keyboard.press('Escape')
    // letti tutti e due: di uno c'è ancora da occuparsi, e il suo segno resta
    await page.waitForFunction(() => document.querySelector('header button[title=Avvisi]')?.textContent === '!')
    await bell(page).click()
    assert.deepEqual((await rows(page)).map(([, first]) => first), ['Burro: finito in sala'])
    await view(page, 'Tutti').dblclick()
    await drop(page).getByText('È arrivato 1 collo').waitFor()
    const [, solved = []] = await rows(page)
    assert.match(solved.at(-1) ?? '', new RegExp(`^${arrived.at(-1)}–10:3\\d$`))
    // il tasto premuto dice che cosa si guarda, e con l'altro si torna indietro
    assert.deepEqual([await view(page, 'Tutti').getAttribute('aria-pressed'), await view(page, 'Da sistemare 1').getAttribute('aria-pressed')], ['true', 'false'])
    await view(page, 'Da sistemare 1').click()
    await drop(page).getByText('È arrivato 1 collo').waitFor({ state: 'detached' })
  })
})

test('SC-127: un clic su un avviso porta lì, alla scheda della cosa o alla pagina del tablet, e con «‹» si torna agli avvisi', async () => {
  await inShop(async (page) => {
    const back = page.getByRole('button', { name: 'Indietro: Avvisi' })
    const goes: readonly (readonly [string, () => Promise<unknown>])[] = [
      ['Non c’è posto per questi prodotti', async () => page.getByRole('region', { name: 'Scarico', exact: true }).waitFor()],
      ['Cassa 1: non serve nessuno', async () => card(page).waitFor()],
      ['Il conto di venerdì è pronto', async () => tablet(page, 'Finanze').getByRole('heading', { name: 'Soldi di venerdì, giorno 33' }).waitFor()],
      ['Sono arrivati 14 colli', async () => assert.equal(await tablet(page, 'Prodotti').locator('[aria-current]').last().innerText(), 'Magazzino')],
    ]
    await page.keyboard.press('n')
    for (const [name, look] of goes) {
      await drop(page).getByRole('button', { name }).click()
      await back.waitFor()
      await look()
      await back.click()
      await drop(page).waitFor()
    }
    // si clicca tutto il suo riquadro, non solo la prima riga (`force`: sopra quelle parole c'è il pulsante)
    await drop(page).getByText('2 colli sono allo scarico: aggiungi uno scaffale.').click({ force: true })
    await back.click()
  }, 'show=full')
  // tre clic: la campana, l'avviso, «Ordina»
  await inShop(async (page) => {
    await bell(page).click()
    await drop(page).getByRole('button', { name: 'Burro: finito in sala' }).click()
    await orderIt(page).click()
    await button(page, /^Paga /).waitFor()
  })
})

test('SC-129: ciò che è grave si legge appena succede, sotto la campana, per cinque secondi, e una volta sola; ciò che c’era già no', async () => {
  await withShopPage('/dev/ui/shop', async (page) => {
    await page.clock.install()
    await open(page)
    await page.mouse.move(700, 400)
    // alle 10:00 il burro manca già da un po': lo dice solo la campana
    await page.clock.runFor(2_000)
    assert.deepEqual([await line(page).count(), await lines(bell(page))], [0, ['1', '!']])
    await untilNews(page)
    assert.deepEqual(await lines(line(page)), ['!', 'Cassa 1: non serve nessuno', '1 cliente aspetta: servi tu.'])
    const { x, y } = await whereStill(line(page)), from = await where(bell(page))
    assert.ok(Math.abs(x - from.x) <= 4 && y >= from.y + from.height && y <= from.y + from.height + 20, JSON.stringify({ x, y, from }))
    await page.clock.runFor(3_900)
    assert.equal(await line(page).count(), 1)
    await page.clock.runFor(1_200)
    await line(page).waitFor({ state: 'detached' })
    // non torna; la campana però ne ha due da leggere
    await page.clock.runFor(2_000)
    assert.deepEqual([await line(page).count(), await lines(bell(page))], [0, ['2', '!']])
  })
})

test('SC-129: cliccando la riga si va dove porta l’avviso, e il primo mezzo secondo il clic è ancora di ciò che sta sotto', async () => {
  await withShopPage('/dev/ui/shop', async (page) => {
    await page.clock.install()
    await open(page)
    await page.mouse.move(700, 400)
    await untilNews(page)
    const under = (): Promise<string | undefined> => page.evaluate(() => document.elementFromPoint(200, 80)?.tagName)
    assert.equal(await under(), 'CANVAS')
    await page.clock.runFor(600)
    assert.notEqual(await under(), 'CANVAS')
    await line(page).getByRole('button', { name: 'Cassa 1: non serve nessuno' }).dblclick()
    // la riga ha finito, e non c'è una pagina a cui tornare
    await page.getByRole('region', { name: 'Cassa 1', exact: true }).waitFor()
    assert.equal(await page.getByRole('button', { name: /^Indietro/ }).count(), 0)
    assert.equal(await line(page).count(), 0)
    // cliccarla è averlo letto
    await page.getByRole('button', { name: 'Avvisi: 1 da leggere' }).waitFor()
  })
})

test('SC-129: la riga sta sotto la finestrella aperta, e con il tablet sulla sua tenda, dove non copre nessun pulsante', async () => {
  await withShopPage('/dev/ui/shop?show=full', async (page) => {
    await page.clock.install()
    await open(page)
    await page.mouse.move(700, 400)
    await page.keyboard.press('1')
    for (const size of [SMALLEST, { width: 1440, height: 900 }]) {
      await resize(page, size)
      const screen = await whereStill(tablet(page)), close = await where(tablet(page).getByRole('button', { name: 'Chiudi' })), said = await where(line(page))
      assert.ok(said.y >= 0 && said.y + said.height < close.y && said.x > screen.x && said.x + said.width <= screen.x + screen.width, JSON.stringify({ screen, close, said }))
    }
    await page.keyboard.press('n')
    const above = await whereStill(drop(page)), below = await where(line(page))
    assert.deepEqual([below.x, below.y], [above.x, above.y + above.height + 8])
    await line(page).getByRole('button').click()
    await page.getByRole('button', { name: 'Indietro: Avvisi' }).click()
    await drop(page).waitFor()
    assert.equal(await line(page).count(), 0)
  })
  // anche dal tablet un clic porta lì, e poi si torna alla sezione in cui si era
  await inShop(async (page) => {
    await page.keyboard.press('2')
    await line(page).getByRole('button', { name: 'Latte fresco: finito in sala' }).click()
    await card(page).waitFor()
    await page.getByRole('button', { name: 'Indietro: Prodotti' }).click()
    await tablet(page, 'Prodotti').waitFor()
  }, 'show=full')
  // nella finestra più piccola gli avvisi scorrono, sopra i comandi della vista. Quando la riga se ne va i pulsanti restano dove sono
  await withShopPage('/dev/ui/shop?show=full', async (page) => {
    await page.clock.install()
    await open(page)
    await resize(page, SMALLEST)
    await page.mouse.move(700, 400)
    await page.keyboard.press('n')
    const before = await whereStill(drop(page)), said = await where(line(page))
    assert.ok(said.y + said.height < (await where(button(page, 'Muri'))).y, JSON.stringify(said))
    await page.clock.runFor(5_100)
    await line(page).waitFor({ state: 'detached' })
    assert.deepEqual(await where(drop(page)), before)
  })
})

test('SC-129: se il puntatore è già lì la riga aspetta che se ne vada; intanto ne arriva un’altra, e si legge quante sono', async () => {
  // con 52 buste alle 10:26 ne restano poche, e alle 10:28 alla cassa non resta nessuno
  await withShopPage('/dev/ui/shop?bags=52', async (page) => {
    await page.clock.install()
    await open(page)
    await page.mouse.move(200, 80)
    await page.keyboard.press('Space')
    await page.clock.runFor(29_000)
    await page.keyboard.press('Space')
    assert.deepEqual([await line(page).count(), await line(page).isVisible(), await lines(bell(page))], [1, false, ['3', '!']])
    await page.mouse.move(700, 400)
    await line(page).getByText('Cassa 1: non serve nessuno').waitFor()
    assert.equal((await lines(line(page))).at(-1), 'e 1 altro')
    await page.clock.runFor(600)
    // di un doppio clic vale solo il primo: il secondo cadrebbe sulla ✕ appena comparsa
    await line(page).getByRole('button', { name: 'e 1 altro' }).dblclick()
    assert.deepEqual((await rows(page)).map(([, first]) => first), ['Cassa 1: non serve nessuno', 'Cassa 1: restano 50 buste', 'Burro: finito in sala'])
  })
})

test('SC-129: con il tablet aperto la riga sta davanti a tutto ciò che c’è dentro', async () => {
  await inShop(async (page) => {
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Magazzino', exact: true }).click()
    await line(page).waitFor()
    // per il primo mezzo secondo un clic non è suo
    await page.waitForTimeout(700)
    // la si porta sopra a ogni pulsante e a ogni scritta della pagina: è sempre lei quella che si vede
    const below = await line(page).evaluate((one) => {
      const things = [...document.querySelectorAll('[role=dialog] button, [role=dialog] h2, [role=dialog] li')].map((thing) => thing.getBoundingClientRect()).filter(({ x, y, width }) => width > 0 && x > 0 && y > 0 && y < innerHeight - 100 && x < innerWidth - 300)
      const box = one.getBoundingClientRect()
      return [things.length > 5, things.filter(({ x, y }) => {
        Object.assign((one as HTMLElement).style, { translate: `${x - box.left}px ${y - box.top}px` })
        return !one.contains(document.elementFromPoint(x + 30, y + 30))
      }).length]
    })
    assert.deepEqual(below, [true, 0])
  }, 'show=full&failing=yes')
})

test('SC-11: senza avvisi la finestrella dice solo che non ce ne sono: in un negozio vuoto «Tutto a posto» sarebbe falso', async () => {
  await inShop(async (page) => {
    await button(page, 'Avvisi').click()
    await drop(page).waitFor()
    assert.deepEqual((await lines(drop(page))).slice(1), ['Avvisi', 'Da sistemare', 'Tutti', 'Nessun avviso.'])
  }, 'rules=real&game=new')
})

test('SC-124: un avviso che aggiunge la pagina conta nella campana finché dura, anche letto, e nella finestrella sta in cima', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await lines(bell(page)), ['4', '!!'])
    await bell(page).click()
    const top = async (): Promise<string[]> => (await rows(page))[0].slice(0, 2)
    assert.deepEqual(await top(), ['!!', 'La partita non si salva'])
    await view(page, 'Tutti').click()
    assert.deepEqual(await top(), ['!!', 'La partita non si salva'])
    await button(page, 'Chiudi').click()
    assert.deepEqual(await lines(bell(page)), ['3', '!!'])
  }, 'show=full&failing=yes')
})

test('SC-127, SC-129: un avviso che aggiunge la pagina passa davanti a quelli delle regole, e un clic porta alle impostazioni', async () => {
  await inShop(async (page) => {
    await line(page).waitFor()
    assert.deepEqual(await lines(line(page)), ['!!', 'La partita non si salva', 'Tieni aperta questa pagina.', 'e 1 altro'])
    assert.deepEqual(await hardToRead(page), [])
    await line(page).getByRole('button', { name: 'La partita non si salva' }).click()
    await tablet(page, 'Impostazioni').getByText('Qui sta la pagina').waitFor()
    assert.equal(await line(page).count(), 0)
  }, 'show=full&failing=yes')
})

test('SC-124, SC-131: «Non c’è niente in vendita» ha accanto uno scaffale vuoto, lo stesso di «Costruisci»', async () => {
  const { state } = furnishedShop(3, ['checkout-compact', 9, 9, 0, ['paper-bags', 300]], ['wall-shelf-small', 2, 2, 2, ['rice', 0]])
  // prima del primo «Apri ora» non si dice
  openedBefore(state)
  advance(state, state.now + 60_000)
  await playing(state, async (page) => {
    const picture = (row: Locator): Promise<string> => row.locator('[data-picture] > span:not([data-waiting])').first().evaluate((image) => getComputedStyle(image).backgroundImage)
    await bell(page).click()
    const empty = drop(page).getByRole('listitem').filter({ hasText: 'Non c’è niente in vendita' })
    await empty.waitFor()
    await page.waitForFunction(() => [...document.querySelectorAll('section[aria-labelledby] li [data-picture] > span')].every((image) => getComputedStyle(image).backgroundImage.startsWith('url("blob:')))
    const seen = await picture(empty)
    await page.keyboard.press('1')
    const shelf = tablet(page).getByRole('listitem').filter({ hasText: 'Scaffale a parete piccolo' }).first()
    await shelf.locator('[data-picture] > span[style*=url]').first().waitFor()
    assert.equal(seen, await picture(shelf))
  })
})

test('CL-145, SC-131: di chi non ha trovato niente si legge quanti sono e il prodotto più cercato, con la sua immagine; un clic porta a quel prodotto', async () => {
  const { state } = furnishedShop(3, ['checkout-compact', 9, 9, 0, ['paper-bags', 300]], ['wall-shelf-small', 2, 2, 2, ['rice', 10]])
  openedBefore(state)
  foundNothing(state, { customers: 5, product: 'olive-oil' })
  await playing(state, async (page) => {
    await bell(page).click()
    const told = drop(page).getByRole('listitem').filter({ hasText: '5 clienti non hanno trovato niente' })
    await told.getByText('Il più cercato: Olio d’oliva').waitFor()
    await told.locator('[data-picture] > span[style*="blob:"]').first().waitFor()
    await told.getByRole('button').first().click()
    await tablet(page, 'Prodotti').getByRole('heading', { level: 2, name: 'Olio d’oliva', exact: true }).waitFor()
  })
})

test('SC-30, SC-129: in una partita appena aperta l’avviso che passa e «Premi Spazio per cominciare» si leggono insieme, a ogni misura', async () => {
  await inShop(async (page) => {
    await line(page).waitFor()
    const begin = page.getByText('Premi Spazio per cominciare', { exact: true })
    for (const size of [SMALLEST, { width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(size)
      const news = await whereStill(line(page)), told = await whereStill(begin), said = JSON.stringify({ size, news, told })
      assert.ok(news.x < 20 && told.x >= news.x + news.width + 8 && told.x + told.width < size.width, said)
      // se ci sta, è in mezzo
      if (size.width >= 1280) assert.ok(Math.abs(told.x + told.width / 2 - size.width / 2) < 1, said)
    }
  }, 'failing=yes')
})
