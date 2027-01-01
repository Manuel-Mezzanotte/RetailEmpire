// La schermata del negozio in finestre diverse (capitolo 8, SC-169…SC-173, SC-183, SC-194): che cosa cambia, che cosa non si taglia, quando si ferma.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { cutWhenLonger, resize, tooSmall, where, whereStill } from './looking'
import { button, cell, inShop, lines, tablet } from './shop-page'
import { card, inEveryState, notice, openFridge, SMALLEST, USUAL } from './states'

const LARGEST = { width: 1920, height: 1080 }
const top = (page: Page): Locator => page.locator('header').first()

test('SC-169, SC-27, SC-E6: sotto 1152 × 620 la partita si ferma e compare l’avviso; allargando si ritrova tutto com’era, e riparte solo se andava', async () => {
  for (const how of ['', 'rules=real&game=full-plan']) {
    await inShop(async (page) => {
      const time = async (): Promise<string> => (await lines(top(page))).find((line) => /\d\d:\d\d/.test(line)) ?? assert.fail('non si legge l’ora')
      const paused = (): Promise<number> => top(page).getByText('In pausa').count()
      /** Se l'ora va avanti: un minuto di gioco è un secondo vero. */
      const goesOn = async (): Promise<boolean> => {
        const before = await time()
        for (let waited = 0; waited < 1_300; waited += 100) {
          await page.waitForTimeout(100)
          if (await time() !== before) return true
        }
        return false
      }
      await page.keyboard.press('Space')
      await page.keyboard.press('2')
      const goods = tablet(page, 'Prodotti')
      await goods.getByRole('searchbox').fill('senza lat')
      assert.equal(await goesOn(), true)
      // alla misura più piccola si gioca ancora
      await resize(page, SMALLEST)
      assert.equal(await goesOn(), true)
      assert.equal(await notice(page).count(), 0)
      await resize(page, { width: 1151, height: 620 })
      await notice(page).waitFor()
      assert.equal(await goesOn(), false, 'sotto l’avviso il tempo va avanti')
      await resize(page, USUAL)
      await notice(page).waitFor({ state: 'detached' })
      assert.deepEqual([await goods.getByRole('searchbox').inputValue(), await goods.getByRole('button', { name: /^Aggiungi / }).count()], ['senza lat', 1])
      assert.deepEqual([await paused(), await goesOn()], [0, true], 'non è ripartita')
      // chi era in pausa ci resta
      await page.keyboard.press('Escape')
      await page.keyboard.press('Space')
      await top(page).getByText('In pausa').waitFor()
      await resize(page, { width: 1152, height: 619 })
      await notice(page).waitFor()
      await resize(page, USUAL)
      await notice(page).waitFor({ state: 'detached' })
      assert.deepEqual([await paused(), await goesOn()], [1, false], 'è ripartita da sola')
    }, how)
  }
})

test('SC-173: con lo zoom al 125% una finestra da 1280 × 720 non basta; lo schermo intero è quello del browser, e il gioco non ha un suo comando', async () => {
  await inShop(async (page) => {
    // lo zoom fa questo: la stessa finestra, con meno punti e più grandi
    const zoom = await page.context().newCDPSession(page)
    await zoom.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 576, deviceScaleFactor: 1.25, mobile: false })
    await notice(page).waitFor()
    assert.match(await notice(page).innerText(), /Allarga la finestra o passa a schermo intero\./)
    assert.equal(await notice(page).getByRole('button').count(), 0)
    await zoom.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false })
    await notice(page).waitFor({ state: 'detached' })
    for (const key of ['f', 'F11']) await page.keyboard.press(key)
    assert.equal(await page.evaluate(() => document.fullscreenElement), null)
    assert.equal(await button(page, /schermo intero/i).count(), 0)
  })
})

test('SC-170: barre, scheda, tablet, margini, tessere per fila e colonna delle sezioni hanno la loro misura, e oltre l’ultima si vede più negozio, non pulsanti più grossi', async () => {
  await inShop(async (page) => {
    /** Quante tessere ci sono nella prima fila di un catalogo. */
    const across = (): Promise<number> => tablet(page, '').locator('.tile:visible:is(li, li > *)').evaluateAll((all) => {
      const tops = all.map((node) => Math.round(node.getBoundingClientRect().top))
      return tops.filter((top) => top === tops[0]).length
    })
    const measure = async (size: { readonly width: number; readonly height: number }) => {
      await resize(page, size)
      await page.keyboard.press('1')
      const panel = await whereStill(tablet(page)), { x, y, width, height } = panel
      const column = await where(tablet(page).getByRole('button', { name: 'Costruisci', exact: true }))
      const build = await across(), pictures = await button(page, 'Scaffali').locator('[data-picture], .picture').count() > 0 && await button(page, 'Scaffali').locator('[data-picture], .picture').first().isVisible()
      await page.keyboard.press('2')
      // si riapre dov'era: la volta prima, nel magazzino
      await button(page, 'Ordina').click()
      await button(page, 'Aggiungi Spaghetti').waitFor()
      const order = await across()
      await button(page, 'Magazzino').click()
      await button(page, /^Spaghetti/).first().waitFor()
      const stock = await tablet(page, 'Prodotti').getByRole('button', { name: /magazzino/ }).evaluateAll((all) => all.filter((node) => Math.round(node.getBoundingClientRect().top) === Math.round(all[0].getBoundingClientRect().top)).length)
      await page.keyboard.press('Escape')
      await tablet(page, 'Prodotti').waitFor({ state: 'detached' })
      return { margins: [y, x, size.height - y - height], tablet: [width, height], column: column.width, build, order, stock, pictures }
    }
    assert.deepEqual(await measure(SMALLEST), { margins: [20, 14, 24], tablet: [1124, 576], column: 84, build: 4, order: 4, stock: 2, pictures: false })
    const usual = await measure(USUAL)
    assert.deepEqual({ ...usual, pictures: null }, { margins: [28, 24, 34], tablet: [1232, 658], column: 90, build: 4, order: 4, stock: 2, pictures: null })
    const large = { margins: [28, 24, 34], tablet: [1872, 1018], column: 90, build: 6, order: 7, stock: 4, pictures: true }
    assert.deepEqual(await measure(LARGEST), large)
    // su uno schermo ancora più grande il tablet resta quello, in mezzo
    assert.deepEqual({ ...await measure({ width: 2560, height: 1440 }), margins: null }, { ...large, margins: null })

    await resize(page, USUAL)
    await page.mouse.click(cell(9, 9).x, cell(9, 9).y)
    for (const size of [SMALLEST, USUAL, LARGEST, { width: 2560, height: 1440 }]) {
      await resize(page, size)
      const [bar, bottom, side] = [await where(top(page)), await where(button(page, 'Costruisci').locator('..')), await whereStill(card(page))]
      // i 56 della barra in basso sono i 50 del pulsante e i 6 del suo spessore
      assert.deepEqual([bar.height, bottom.height + 6, side.width], [44, 56, 432], JSON.stringify(size))
      assert.ok(bottom.y + bottom.height + 6 <= size.height && bottom.y + bottom.height + 6 >= size.height - 14, `${JSON.stringify(size)}: la barra in basso sta a ${bottom.y}`)
    }
  })
})

test('SC-28: sotto i 1370 punti la scheda finisce sopra i pulsanti in basso e non ne copre nessuno; dove c’è posto scende di fianco', async () => {
  await inShop(async (page) => {
    await openFridge(page)
    for (const [width, height] of [[1152, 620], [1200, 900], [1280, 720], [1369, 700], [1370, 700], [1440, 900]] as const) {
      await resize(page, { width, height })
      const side = await whereStill(card(page)), about = `${width} × ${height}`
      for (const name of ['Costruisci', 'Prodotti', 'Finanze', 'Muri', 'Tu', 'Tutto il negozio']) {
        const one = await where(button(page, name)), apart = side.x >= one.x + one.width || side.y + side.height + 8 <= one.y
        assert.ok(apart, `${about}: la scheda copre «${name}»`)
        // e si preme davvero: nel suo centro non c'è altro
        assert.equal(await button(page, name).evaluate((node) => { const { left, top, width, height } = node.getBoundingClientRect(); return node.contains(document.elementFromPoint(left + width / 2, top + height / 2)) }), true, `${about}: «${name}»`)
      }
      assert.ok(side.y >= 44 && side.x + side.width <= width, about)
      // ciò che non ci sta scorre: i pulsanti della scheda si vedono sempre tutti
      for (const name of ['Rifornisci', 'Sposta', 'Vendi']) {
        const one = await where(card(page).getByRole('button', { name: new RegExp(`^${name}`) }).first())
        assert.ok(one.y >= side.y && one.y + one.height <= side.y + side.height, `${about}: «${name}» esce dalla scheda`)
      }
    }
  })
})

test('SC-194: nemmeno con i numeri più lunghi una voce esce dalla barra o ne copre un’altra; XP, giorno e anno non si vedono, ma si leggono fermando il mouse e ad alta voce', async () => {
  await withPage('/dev/ui', async (page) => {
    const bar = page.getByTestId('bar-longest').locator('header')
    await bar.waitFor()
    const hidden = ['1.234.567 / 2.345.678 XP', 'giorno 360, anno 12'], always = ['128', '!!', 'Livello 100', '48 PS', '−1.234.567,89 €', 'Mercoledì 23:59', 'In pausa', 'In chiusura']
    for (let width = 1920; width >= 1152; width -= 32) {
      await resize(page, { width, height: 720 })
      const read = await lines(bar)
      for (const one of [...always, ...hidden]) assert.ok(read.includes(one), `${width}: manca «${one}» in ${read.join(' | ')}`)
      // chi vede non li trova in vista: sono larghi un punto
      for (const one of hidden) assert.ok((await where(bar.getByText(one))).width <= 1, `${width}: «${one}» è in vista`)
      // un tasto o una voce accanto all'altra, senza toccarsi e tutti nella finestra; resta anche il posto per la nuvola sbarrata
      const parts = await bar.locator('button, [title]').evaluateAll((all) => all.filter((node) => !node.parentElement?.closest('button, [title]')).map((node) => [node.getBoundingClientRect().left, node.getBoundingClientRect().right, node.scrollWidth - node.clientWidth]))
      parts.forEach(([left, right, cut], at) => assert.ok(left >= 0 && right <= width && cut <= 1 && (at === 0 || left >= parts[at - 1][1]), `${width}: ${JSON.stringify(parts)}`))
      const titles = (await bar.locator('[title]').evaluateAll((all) => all.map((node) => node.getAttribute('title')))).join(' ').replaceAll('\u00a0', ' ')
      for (const one of hidden) assert.ok(titles.includes(one), titles)
    }
  })
})

test('SC-171: nessuna scritta è più piccola di 16 e nessun pulsante più basso di 32, nemmeno nella finestra più piccola', async () => {
  await inEveryState(async (page, state) => { assert.deepEqual(await tooSmall(page), [], state) })
})

test('SC-183: i nomi stanno in due righe al massimo e non finiscono con i puntini; pulsanti e titoli hanno posto per un terzo in più, nelle due lingue', async () => {
  for (const english of [false, true]) {
    await inEveryState(async (page, state) => {
      const about = `${english ? 'in inglese' : 'in italiano'}, ${state}`
      assert.deepEqual(await cutWhenLonger(page, 'button, h1, h2, p, span', 'section, [role=dialog], header, .on-bar'), [], about)
      // un nome è un elemento con del testo suo: in una tessera ce n'è più d'uno, con sotto quanti pezzi ha
      const names = await page.locator('li button, li button *, h2, h3, .on-bar p').evaluateAll((all) => all.filter((node) => node.getBoundingClientRect().width > 1 && [...node.childNodes].some((one) => one.nodeType === 3 && one.nodeValue?.trim())).map((node) => {
        // una riga è dove c'è del testo, a una certa altezza: il giorno e la sua ora, uno accanto all'altra e di due grandezze, sono sulla stessa
        const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), at: number[] = []
        while (texts.nextNode()) {
          const text = document.createRange()
          text.selectNodeContents(texts.currentNode)
          for (const { top, bottom } of text.getClientRects()) if (!at.some((middle) => Math.abs(middle - (top + bottom) / 2) < 6)) at.push((top + bottom) / 2)
        }
        return { name: node.textContent, rows: at.length, cut: getComputedStyle(node).overflow !== 'visible' && (node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 8) }
      }))
      assert.deepEqual(names.filter(({ rows, cut }) => rows > 2 || cut), [], about)
    }, english)
  }
})

test('SC-172: se non ci sta in altezza scorre il contenuto: titolo, ✕ e pulsanti in fondo restano fermi e in vista', async () => {
  await inShop(async (page) => {
    await resize(page, SMALLEST)
    /** Allunga ciò che c'è dentro, come farebbe un arredo con più ripiani; poi scorre fino in fondo e guarda che cosa si è mosso. */
    const scrolls = async (panel: Locator, inside: Locator, still: Locator[]): Promise<void> => {
      await whereStill(panel)
      const before = await Promise.all([panel, ...still].map(where))
      await inside.evaluate((list) => { for (let more = 0; more < 4; more++) list.append(...[...list.children].map((node) => node.cloneNode(true))) })
      const after = await Promise.all(still.map(where)), whole = await where(panel)
      assert.ok(whole.y >= 0 && whole.y + whole.height <= SMALLEST.height, `esce dalla finestra: ${JSON.stringify(whole)}`)
      const last = inside.locator('> *').last()
      assert.equal(await last.evaluate((node, bottom) => node.getBoundingClientRect().top > bottom, whole.y + whole.height), true, 'ci stava tutto: la prova non prova niente')
      await last.scrollIntoViewIfNeeded()
      const seen = await where(last), end = await Promise.all(still.map(where))
      assert.ok(seen.y > whole.y && seen.y + seen.height <= whole.y + whole.height, `non si arriva in fondo: ${JSON.stringify({ seen, whole })}`)
      assert.deepEqual(end, after)
      // titolo e ✕ sono dov'erano anche prima che si allungasse
      assert.deepEqual(end.slice(0, 2), before.slice(1, 3))
    }
    await page.keyboard.press('1')
    const panel = tablet(page)
    await scrolls(panel, panel.getByRole('list'), [panel.getByRole('button', { name: 'Costruisci', exact: true }), panel.getByRole('button', { name: 'Chiudi' })])
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'detached' })
    await page.keyboard.press('1')
    await panel.getByRole('listitem').nth(4).getByRole('button').first().click()
    await panel.getByRole('button', { name: /^Indietro: / }).waitFor()
    await scrolls(panel, panel.locator('.scrolls').last(), [panel.getByRole('button', { name: 'Costruisci', exact: true }), panel.getByRole('button', { name: 'Chiudi' }), panel.getByRole('button', { name: 'Compra' })])
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'detached' })
    await resize(page, USUAL)
    await openFridge(page)
    await resize(page, SMALLEST)
    // i ripiani sono al loro posto, in colonne: si allunga il disegno intero
    await scrolls(card(page), card(page).getByRole('list').locator('..'), [card(page).getByRole('heading').first(), button(page, 'Chiudi'), button(page, /^Rifornisci/)])
  })
})
