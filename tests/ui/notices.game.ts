// Gli avvisi (capitolo 8, SC-124…SC-130): la campana, la finestrella che ne scende, dove porta un clic, la riga di ciò che è appena successo.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { hardToRead, resize, where, whereStill } from './looking'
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
      ['!', 'Latte fresco: nessun pezzo in sala', 'Nel retro ce n’è: rifornisci.', '11:24'],
      ['!', 'Cassa 1: non serve nessuno', '3 clienti aspettano: servi tu.', '11:21'],
      ['!', 'Il magazzino è pieno', '2 colli sono rimasti allo scarico.', '10:40'],
      ['i', 'Sono arrivati 14 colli', '12 sono in magazzino, 2 allo scarico.', '10:40'],
      ['i', 'Il conto di venerdì è pronto', 'Utile 43,20 €.', '00:00'],
    ])
    // quelli da leggere si riconoscono: hanno la prima riga in grassetto
    const bold = await drop(page).getByRole('listitem').evaluateAll((all) => all.map((row) => [...row.querySelectorAll('span, button')].some((node) => node.children.length === 0 && getComputedStyle(node).fontWeight === '600')))
    assert.deepEqual(bold, [true, false, false, true, true])
    // sta sotto il suo pulsante, larga 420 (SC-02)
    const { x, y, width } = await whereStill(drop(page))
    assert.deepEqual([x, y, width], [12, 56, 420])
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
    await page.clock.runFor(9_000)
    await drop(page).getByText('Nessun avviso.').waitFor()
    await button(page, 'Mostra: da sistemare').click()
    const [solved = '', ...more] = await unserved('3 clienti aspettano: servi tu.')
    assert.deepEqual([solved.slice(0, -1), more], [`${since}–10:4`, []])
  })
})

test('SC-126, SC-129, SC-130: ciò che è solo da sapere fa salire il numero e basta; chiusa la finestrella è letto, e si ritrova negli ultimi sette giorni, con l’ora di inizio e quella di fine', async () => {
  await withShopPage('/dev/ui/shop', async (page) => {
    await page.clock.install()
    await open(page)
    // un ordine, e mezz'ora dopo il camion
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').getByRole('listitem').first().getByRole('button', { name: '+1 collo' }).click()
    await button(page, 'Guarda e paga').click()
    await button(page, /^Paga /).click()
    await tablet(page, 'Prodotti').getByRole('table').waitFor()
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
    assert.deepEqual((await rows(page)).map(([, first]) => first), ['Burro: nessun pezzo in sala'])
    // l'elenco si allunga, e un secondo clic cadrebbe su un avviso
    await button(page, 'Mostra: da sistemare').dblclick()
    await drop(page).getByText('È arrivato 1 collo').waitFor()
    const [, solved = []] = await rows(page)
    assert.match(solved.at(-1) ?? '', new RegExp(`^${arrived.at(-1)}–10:3\\d$`))
    // «Mostra» dice che cosa si guarda, e torna indietro
    await button(page, 'Mostra: ultimi 7 giorni').click()
    await drop(page).getByText('È arrivato 1 collo').waitFor({ state: 'detached' })
  })
})

test('SC-127: un clic su un avviso porta lì, alla scheda della cosa o alla pagina del tablet, e con «‹» si torna agli avvisi', async () => {
  await inShop(async (page) => {
    const back = page.getByRole('button', { name: 'Indietro: Avvisi' })
    const goes: readonly (readonly [string, () => Promise<unknown>])[] = [
      ['Il magazzino è pieno', async () => assert.deepEqual((await lines(card(page))).slice(0, 2), ['Avvisi', 'Scarico'])],
      ['Cassa 1: non serve nessuno', async () => assert.equal((await lines(card(page)))[0], 'Avvisi')],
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
    await drop(page).getByText('2 colli sono rimasti allo scarico.').click({ force: true })
    await back.click()
    // la pagina del conto arriva più avanti: quell'avviso si legge e basta
    assert.equal(await drop(page).getByRole('button', { name: 'Il conto di venerdì è pronto' }).count(), 0)
  }, 'show=full')
  // tre clic: la campana, l'avviso, «Ordina»
  await inShop(async (page) => {
    await bell(page).click()
    await drop(page).getByRole('button', { name: 'Burro: nessun pezzo in sala' }).click()
    await tablet(page, 'Prodotti').getByRole('region', { name: 'Dov’è la merce' }).getByRole('button', { name: 'Ordina' }).click()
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
    const { x, y, width } = await whereStill(line(page))
    assert.deepEqual([x, y, width], [12, 56, 420])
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
    assert.equal((await lines(card(page)))[0], 'Cassa 1')
    assert.equal(await line(page).count(), 0)
    // cliccarla è averlo letto
    await page.getByRole('button', { name: 'Avvisi: 1 da leggere' }).waitFor()
  })
})

test('SC-129: la riga sta sotto la finestrella aperta, e con il tablet in alto a destra sotto la ✕', async () => {
  await withShopPage('/dev/ui/shop?show=full', async (page) => {
    await page.clock.install()
    await open(page)
    await page.mouse.move(700, 400)
    await page.keyboard.press('1')
    const screen = await whereStill(tablet(page)), close = await where(tablet(page).getByRole('button', { name: 'Chiudi' })), said = await where(line(page))
    assert.ok(said.y >= close.y + close.height && said.y < close.y + close.height + 20 && said.x + said.width <= screen.x + screen.width && said.x + said.width > close.x, JSON.stringify({ screen, close, said }))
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
    await line(page).getByRole('button', { name: 'Latte fresco: nessun pezzo in sala' }).click()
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
    assert.deepEqual((await rows(page)).map(([, first]) => first), ['Cassa 1: non serve nessuno', 'Cassa 1: restano 50 buste', 'Burro: nessun pezzo in sala'])
  })
})

test('SC-129: con il tablet aperto la riga sta davanti a tutto ciò che c’è dentro, anche ai titoli di una tabella', async () => {
  await inShop(async (page) => {
    await button(page, 'Prodotti').click()
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Magazzino', exact: true }).click()
    const { x, y, width, height } = await whereStill(tablet(page, 'Prodotti').getByRole('columnheader').last())
    await line(page).waitFor()
    // per il primo mezzo secondo un clic non è suo
    await page.waitForTimeout(700)
    // in questa pagina i titoli stanno più in basso della riga: la si porta lì sopra
    assert.equal(await line(page).evaluate((one, [left, top]) => {
      const box = one.getBoundingClientRect()
      Object.assign((one as HTMLElement).style, { translate: `${left - box.left - 30}px ${top - box.top - 20}px` })
      return one.contains(document.elementFromPoint(left, top))
    }, [x + width / 2, y + height / 2]), true)
  }, 'show=full&failing=yes')
})

test('SC-11: senza avvisi la finestrella dice solo che non ce ne sono: in un negozio vuoto «Tutto a posto» sarebbe falso', async () => {
  await inShop(async (page) => {
    await button(page, 'Avvisi').click()
    await drop(page).waitFor()
    assert.deepEqual(await lines(drop(page)), ['Avvisi', 'Nessun avviso.', 'Mostra: da sistemare'])
  }, 'rules=real&game=new')
})

test('SC-124: un avviso che aggiunge la pagina conta nella campana finché dura, anche letto, e nella finestrella sta in cima', async () => {
  await inShop(async (page) => {
    assert.deepEqual(await lines(bell(page)), ['4', '!!'])
    await bell(page).click()
    const top = async (): Promise<string[]> => (await rows(page))[0].slice(0, 2)
    assert.deepEqual(await top(), ['!!', 'La partita non si salva'])
    await button(page, 'Mostra: da sistemare').click()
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
