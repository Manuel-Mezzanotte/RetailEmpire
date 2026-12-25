// La schermata del negozio in finestre diverse (capitolo 8, SC-169…SC-173, SC-183, SC-194): che cosa cambia, che cosa non si taglia, quando si ferma.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { cutWhenLonger, resize, tooSmall, where, whereStill } from './looking'
import { button, cell, inShop, lines, point, tablet } from './shop-page'

const SMALLEST = { width: 1152, height: 620 }, USUAL = { width: 1280, height: 720 }, LARGEST = { width: 1920, height: 1080 }
const notice = (page: Page): Locator => page.getByRole('alertdialog', { name: 'Risoluzione troppo bassa per giocare.' })
const card = (page: Page): Locator => page.locator('section[aria-labelledby]')
const top = (page: Page): Locator => page.locator('header').first()
/** Il tablet in una lingua o nell'altra. */
const anyTablet = (page: Page): Locator => page.getByRole('dialog', { name: /^(Costruisci|Build)$/ })

test('SC-169: sotto 1152 × 620 la partita si ferma e compare l’avviso; allargando si ritrova tutto com’era, e riparte solo se andava', async () => {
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
      await page.keyboard.press('1')
      await tablet(page).getByRole('button', { name: 'Refrigerazione' }).click()
      await tablet(page).getByRole('searchbox').fill('due')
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
      assert.deepEqual([await tablet(page).getByRole('searchbox').inputValue(), await tablet(page).getByRole('listitem').count()], ['due', 1])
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

test('SC-170: barre, scheda, tablet, riquadri e categorie hanno la loro misura, e oltre l’ultima si vede più negozio, non pulsanti più grossi', async () => {
  await inShop(async (page) => {
    await page.keyboard.press('1')
    await whereStill(tablet(page))
    const measure = async (size: { readonly width: number; readonly height: number }) => {
      await resize(page, size)
      const panel = await whereStill(tablet(page)), categories = await where(tablet(page).getByRole('navigation', { name: 'Categorie' }))
      const boxes = await tablet(page).getByRole('listitem').evaluateAll((all) => all.map((node) => node.getBoundingClientRect().toJSON() as DOMRect))
      const columns = boxes.filter(({ y }) => y === boxes[0].y).length, page_ = await where(tablet(page).getByRole('list'))
      const picture = await where(tablet(page).getByRole('listitem').first().locator('[aria-hidden]').first())
      const icon = await tablet(page).locator('header').getByRole('button', { name: 'Costruisci' }).locator('svg').isVisible()
      return {
        tablet: [Math.round(panel.width), Math.round(panel.height)], categories: Math.round(categories.width), columns, icon,
        // quante righe così entrerebbero nella pagina: lo spazio fra una e l'altra è 12
        rows: Math.round((panel.height - (page_.y - panel.y) - 16) / (boxes[0].height + 12)), picture: Math.round(picture.height),
      }
    }
    const small = await measure(SMALLEST), usual = await measure(USUAL), large = await measure(LARGEST), huge = await measure({ width: 2560, height: 1440 })
    assert.deepEqual({ ...small, picture: small.picture >= 80 }, { tablet: [1106, 595], categories: 180, columns: 4, rows: 2, icon: false, picture: true })
    assert.deepEqual({ ...usual, picture: usual.picture >= 100 }, { tablet: [1165, 662], categories: 190, columns: 4, rows: 2, icon: true, picture: true })
    assert.deepEqual({ ...large, picture: large.picture >= 130 }, { tablet: [1728, 972], categories: 230, columns: 6, rows: 3, icon: true, picture: true })
    assert.deepEqual(huge, large)

    await page.keyboard.press('Escape')
    await resize(page, USUAL)
    await page.mouse.click(cell(9, 9).x, cell(9, 9).y)
    for (const [size, width] of [[SMALLEST, 300], [USUAL, 340], [LARGEST, 380], [{ width: 2560, height: 1440 }, 380]] as const) {
      await resize(page, size)
      const [bar, bottom, side] = [await where(top(page)), await where(button(page, 'Costruisci').locator('..')), await whereStill(card(page))]
      assert.deepEqual([bar.height, bottom.height, bottom.y + bottom.height, Math.round(side.width)], [44, 56, size.height, width], JSON.stringify(size))
    }
  })
})

test('SC-194: se la barra in alto non ci sta si tolgono gli XP e poi l’anno, che si leggono fermando il mouse; livello, saldo, ora e stato restano sempre', async () => {
  await withPage('/dev/ui', async (page) => {
    const bar = page.getByTestId('bar-longest').locator('header')
    await bar.waitFor()
    const xp = '1.234.567 / 2.345.678 XP', year = ', anno 12', removed: string[] = []
    for (let width = 1920; width >= 1152; width -= 32) {
      await resize(page, { width, height: 720 })
      const text = (await bar.innerText()).replaceAll('\u00a0', ' ')
      for (const always of ['Liv. 100', '-1.234.567,89 €', 'Mercoledì 23:59 · giorno 360', 'In chiusura']) assert.ok(text.replace('−', '-').includes(always), `${width}: manca ${always} in «${text}»`)
      const seen = [text.includes(xp) ? 'XP' : '', text.includes(year) ? 'anno' : ''].filter(Boolean).join(' ')
      if (removed.at(-1) !== seen) removed.push(seen)
      // niente esce dalla barra, e nessuna voce sta sopra un'altra
      const parts = await bar.locator('> div').evaluateAll((all) => all.map((node) => [node.getBoundingClientRect().left, node.getBoundingClientRect().left + node.scrollWidth]))
      parts.forEach(([left, right], at) => assert.ok(left >= 0 && right <= width && (at === 0 || left >= parts[at - 1][1]), `${width}: ${JSON.stringify(parts)}`))
      // ciò che manca si legge fermando il mouse sulla sua voce
      const titles = (await bar.locator('[title]').evaluateAll((all) => all.map((node) => (node as HTMLElement).title))).join(' ').replaceAll('\u00a0', ' ')
      assert.ok(titles.includes(xp) && titles.includes(`giorno 360${year}`), titles)
    }
    assert.deepEqual(removed, ['XP anno', 'anno'])
    // nemmeno con questi numeri l'anno se ne va. Si allunga il saldo una cifra alla volta, oltre ciò che nel gioco può succedere
    const digits = await bar.locator('span.text-bar-urgent').evaluate((node) => {
      let long = '−1'
      do {
        long += '9'
        node.textContent = long
        window.dispatchEvent(new Event('resize'))
      } while (node.closest('header')?.dataset.without === 'xp' && long.length < 80)
      return long
    })
    assert.deepEqual(await lines(bar), ['Liv. 100', '48 PS', digits, 'Mercoledì 23:59 · giorno 360', 'In pausa', 'In chiusura'])
    assert.equal(await bar.evaluate((node) => node.scrollWidth <= node.clientWidth), true)
    // con i numeri di tutti i giorni a 1280 ci sta tutto, e a 1152 gli XP si leggono fermando il mouse (SC-170)
    for (const [width, wanted] of [[1280, true], [1152, false]] as const) {
      await resize(page, { width, height: 720 })
      assert.equal((await page.getByTestId('bar-usual').innerText()).replaceAll('\u00a0', ' ').includes('1.450 / 2.000 XP'), wanted, String(width))
    }
  })
})

/** Un frigorifero a due porte: ha la scheda più lunga. */
async function openFridge(page: Page): Promise<void> {
  const { x, y } = await point(page, 8, 2)
  await page.locator('.pointer-events-none.absolute.w-max').getByText(/(a due porte|Double-door fridge) 1/).waitFor()
  await page.mouse.click(x, y)
  await card(page).getByRole('list').waitFor()
}

/** Tutto ciò che si può vedere adesso, uno stato alla volta, nella finestra più piccola. Si comincia da quella solita, a negozio chiuso. */
async function inEveryState(look: (page: Page, state: string) => Promise<void>, english = false): Promise<void> {
  const speak = async (page: Page): Promise<void> => {
    if (!english) return
    await page.mouse.move(4, USUAL.height / 2)
    await button(page, 'English').click()
    await page.mouse.move(600, 300)
  }
  const openTablet = async (page: Page): Promise<void> => {
    await page.keyboard.press('1')
    await anyTablet(page).getByRole('listitem').nth(7).waitFor()
    await whereStill(anyTablet(page))
  }
  const openItem = async (page: Page): Promise<void> => {
    await anyTablet(page).getByRole('listitem').nth(6).getByRole('button').first().click()
    await anyTablet(page).locator('footer').waitFor()
  }
  await inShop(async (page) => {
    await speak(page)
    await openFridge(page)
    await resize(page, SMALLEST)
    await look(page, 'una scheda')
    await page.keyboard.press('Escape')
    await look(page, 'il negozio')
    await openTablet(page)
    await look(page, 'gli arredi')
    await openItem(page)
    await look(page, 'la pagina di un arredo')
    await page.keyboard.press('Enter')
    await button(page, /Annulla|Cancel/).waitFor()
    await page.mouse.move(600, 300)
    await page.locator('.pointer-events-none.absolute.w-max').waitFor()
    await look(page, 'la posa')
    await resize(page, { width: 1100, height: 600 })
    await notice(page).or(page.getByRole('alertdialog')).waitFor()
    await look(page, 'l’avviso della finestra piccola')
  })
  // con 100 € non si può comprare niente: al posto di ogni «Compra» c'è quanto manca
  await inShop(async (page) => {
    await speak(page)
    await resize(page, SMALLEST)
    await openTablet(page)
    await look(page, 'gli arredi, senza soldi')
    await openItem(page)
    await look(page, 'la pagina di un arredo, senza soldi')
  }, 'rules=real&game=first-furniture')
}

test('SC-171: nessuna scritta è più piccola di 14 e nessun pulsante più basso di 32, nemmeno nella finestra più piccola', async () => {
  await inEveryState(async (page, state) => { assert.deepEqual(await tooSmall(page), [], state) })
})

test('SC-183: i nomi stanno in due righe al massimo e non finiscono con i puntini; pulsanti e titoli hanno posto per un terzo in più, nelle due lingue', async () => {
  for (const english of [false, true]) {
    await inEveryState(async (page, state) => {
      const about = `${english ? 'in inglese' : 'in italiano'}, ${state}`
      assert.deepEqual(await cutWhenLonger(page, 'button, h1, h2, p, span', 'section, [role=dialog], header, .on-bar'), [], about)
      const names = await page.locator('li button, h2, .on-bar p').evaluateAll((all) => all.filter((node) => node.getBoundingClientRect().width).map((node) => {
        const text = document.createRange()
        text.selectNodeContents(node)
        return { name: node.textContent, rows: new Set([...text.getClientRects()].map(({ top }) => Math.round(top))).size, cut: getComputedStyle(node).textOverflow === 'ellipsis' || getComputedStyle(node).webkitLineClamp !== 'none' }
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
    await scrolls(panel, panel.getByRole('list'), [panel.locator('header').getByRole('button', { name: 'Costruisci' }), panel.getByRole('button', { name: 'Chiudi' }), panel.getByRole('searchbox')])
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'detached' })
    await page.keyboard.press('1')
    await panel.getByRole('listitem').nth(4).getByRole('button').first().click()
    await panel.locator('footer').waitFor()
    await scrolls(panel, panel.getByRole('list'), [panel.locator('header').getByRole('button', { name: 'Costruisci' }), panel.getByRole('button', { name: 'Chiudi' }), panel.getByRole('button', { name: 'Compra' })])
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'detached' })
    await resize(page, USUAL)
    await openFridge(page)
    await resize(page, SMALLEST)
    await scrolls(card(page), card(page).getByRole('list'), [card(page).getByRole('heading'), button(page, 'Chiudi')])
  })
})
