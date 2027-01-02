// «Nuova partita» nella pagina del gioco, con il mouse e con la tastiera. Frasi, colori, ordine e misure sono riscritti qui a mano dai capitoli
// 1, 8 e 9.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { graphicsCards, startCounting, whatRuns } from '../what-runs'
import { button, inMenu, writeSignIn } from './entry-page'
import { chosen, create, imagesKept, inShop, nameField, namesOf, option, options, signImage, signShows, startOf, withNewGame, type Choice } from './new-game-page'

const RULE = 'Usa da 2 a 24 caratteri, con almeno una lettera o una cifra.'
const FOR_GOOD = 'Simbolo, avatar e difficoltà poi non si cambiano.'
const SYMBOLS = ['Cestino', 'Carrello', 'Mela', 'Carota', 'Pane', 'Bottiglia', 'Foglia', 'Sole', 'Stella', 'Casetta', 'Corona', 'Spunta']
const COLORS = [['Verde', '#008577'], ['Arancio', '#ff9433'], ['Blu', '#225787'], ['Lampone', '#a73d63'], ['Viola', '#6b599b'], ['Verde scuro', '#103536']] as const

const where = async (thing: Locator) => await thing.boundingBox() ?? assert.fail('non si vede')
const isOff = async (page: Page): Promise<boolean> => await create(page).getAttribute('aria-disabled') === 'true'
/** Il messaggio sotto il nome: che cosa dice, di che colore, e se ha il segno di un errore. Se non c'è niente da dire, `null`. */
const said = (page: Page): Promise<{ text: string; color: string; sign: boolean } | null> => nameField(page).evaluate((node) => {
  const line = document.getElementById(node.getAttribute('aria-describedby') ?? '')
  return line && { text: line.innerText, color: getComputedStyle(line).color, sign: line.querySelector('svg') !== null }
})
/** Su che cosa sta la tastiera: la scelta, o il pulsante. */
const focused = (page: Page): Promise<string | null | undefined> => page.evaluate(() => {
  const here = document.activeElement
  return here?.getAttribute('aria-label') ?? (here as HTMLInputElement | null)?.labels?.[0]?.textContent ?? here?.textContent
})

test('PA-18, SC-22: è già tutto scelto tranne il nome; scritto quello, «Crea partita» si accende e si entra nel negozio, ancora chiuso', async () => {
  await withNewGame(async (page) => {
    await page.getByRole('heading', { name: 'Nuova partita', exact: true }).waitFor()
    assert.deepEqual(await chosen(page), { Simbolo: 'Mela', Principale: 'Verde', Secondario: 'Arancio', Avatar: 'Maschile', Difficoltà: 'Medio' })
    assert.equal(await nameField(page).inputValue(), '')
    assert.equal(await focused(page), 'Nome del negozio')
    // l'insegna c'è già, con il simbolo e senza nome
    await signShows(page, '>3<', '#008577', '#ff9433')

    // spento non fa niente, né con il mouse né con Invio
    assert.ok(await isOff(page))
    await create(page).click({ force: true })
    await nameField(page).press('Enter')
    await page.waitForTimeout(100)
    await nameField(page).fill('  Mercato di Sant’Anna ')
    assert.equal(await isOff(page), false)
    await signShows(page, "Mercato di Sant'Anna")

    await option(page, 'Simbolo', 'Carota').click()
    await option(page, 'Principale', 'Blu').click()
    await option(page, 'Secondario', 'Viola').click()
    await option(page, 'Avatar', 'Femminile').click()
    await option(page, 'Difficoltà', 'Difficile').click()
    await signShows(page, "Mercato di Sant'Anna", '>4<', '#225787', '#6b599b')

    await create(page).click()
    await inShop(page)
    for (const text of ['Chiuso', 'In pausa', '1.500,00 €']) await page.getByText(text, { exact: true }).waitFor()
    const { seed, game, ...rest } = await startOf(page)
    assert.deepEqual(rest, { shop: "Mercato di Sant'Anna", symbol: 3, main: 26, second: 28, avatar: 0, difficulty: 'hard' })
    assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)
    assert.match(game, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

test('PA-19: accanto al nome si legge perché «Crea partita» è spento; chi non ha ancora finito di scrivere non ha sbagliato', async () => {
  await withNewGame(async (page) => {
    // in grigio e senza segno, o in rosso con il segno
    const quiet = (text: string) => ({ text, color: 'rgb(81, 100, 138)', sign: false }), wrong = (text: string) => ({ text, color: 'rgb(188, 43, 54)', sign: true })
    const cases: readonly (readonly [typed: string, message: ReturnType<typeof quiet> | null])[] = [
      ['', quiet(RULE)],
      ['   ', quiet(RULE)],
      ['a', quiet(RULE)],
      ['Via Roma', null],
      ['x'.repeat(24), null],
      ['x'.repeat(25), wrong(RULE)],
      ['...', wrong(RULE)],
      ['Roma @ casa', wrong('Sull’insegna non si può scrivere: @')],
      ['Roma! #1 @Roma@ #2!', wrong('Sull’insegna non si può scrivere: ! # @')],
      ['!"£$%()=', wrong('Sull’insegna non si può scrivere: ! " £ $ %')],
      ['24', null],
    ]
    for (const [typed, message] of cases) {
      await nameField(page).fill(typed)
      assert.deepEqual(await said(page), message, `«${typed}»`)
      assert.equal(await isOff(page), message !== null, `«${typed}»: il pulsante`)
      // chi usa un lettore di schermo sente lo stesso motivo sul pulsante
      const reason = await create(page).evaluate((node) => document.getElementById(node.getAttribute('aria-describedby') ?? '')?.textContent ?? '')
      assert.equal(reason, message?.text ?? '', `«${typed}»: il motivo del pulsante`)
      assert.equal(await nameField(page).getAttribute('aria-invalid'), String(message?.sign ?? false), `«${typed}»`)
    }
    // intanto l'insegna mostra ciò che può: qui senza la chiocciola, con i due spazi che aveva attorno
    await nameField(page).fill('Roma @ casa')
    await signShows(page, '>Roma  casa<')
  })
})

test('SC-22, SC-169, SC-172: le scelte a sinistra e l’insegna a destra; anche nella finestra più piccola si vede tutto senza scorrere, in italiano e in inglese', async () => {
  await withNewGame(async (page) => {
    for (const [language, name, last] of [['it', 'Nome del negozio', 'Crea partita'], ['en', 'Store name', 'Create game']] as const) {
      await page.evaluate((language) => localStorage.setItem('language', language), language)
      await page.reload()
      await button(page, language === 'it' ? 'Nuova partita' : 'New game').click()
      // con una lettera di troppo c'è anche il motivo, sotto il nome
      const input = page.getByLabel(name, { exact: true })
      await input.fill('W'.repeat(25))
      for (const [width, height] of [[1152, 620], [1280, 720], [1440, 860], [1440, 900], [2560, 1440]]) {
        await page.setViewportSize({ width, height })
        const at = `${language}, ${width} × ${height}`, tray = await where(page.getByRole('main').locator('section').first()), difficulty = await where(page.getByRole('radiogroup', { name: /^Diffic/ }))
        const symbols = await where(page.getByRole('radiogroup').first()), sign = await where(page.locator('form img[alt]:not([alt=""])')), below = await where(button(page, last))
        const why = await input.evaluate((node) => document.getElementById(node.getAttribute('aria-describedby') ?? '')?.getBoundingClientRect().bottom ?? NaN)
        assert.ok(why <= symbols.y + 1, `${at}: il motivo finisce sotto i simboli`)
        assert.ok(sign.x > symbols.x + symbols.width && sign.width > symbols.width, `${at}: l’insegna non è accanto alle scelte`)
        for (const [what, box] of Object.entries({ difficulty, below, sign })) assert.ok(box.y + box.height < tray.y + tray.height && box.x + box.width < tray.x + tray.width, `${at}: ${what} esce dal vassoio`)
        assert.ok(tray.y + tray.height < height && below.y >= sign.y + sign.height, at)
      }
    }
  })
})

test('PA-20: dodici simboli già pronti, ognuno con il suo nome e il suo disegno; un’immagine sua non si carica', async () => {
  await withNewGame(async (page) => {
    assert.deepEqual(await namesOf(page, 'Simbolo'), SYMBOLS)
    const drawings = await page.getByRole('radiogroup', { name: 'Simbolo' }).locator('path').evaluateAll((all) => all.map((path) => path.getAttribute('d')))
    assert.equal(new Set(drawings).size, 12)
    for (const [at, name] of SYMBOLS.entries()) {
      await option(page, 'Simbolo', name).click()
      assert.equal((await chosen(page)).Simbolo, name)
      await signShows(page, `>${at + 1}<`)
    }
    assert.equal(await page.locator('input[type=file]').count(), 0)
  })
})

test('PA-21, SC-190: sei colori per riga con il loro nome; quello preso in una riga nell’altra è spento, e torna libero appena si cambia', async () => {
  await withNewGame(async (page) => {
    const off = async (choice: Choice) => options(page, choice).evaluateAll((all) => all.filter((one) => (one as HTMLInputElement).disabled).map((one) => one.getAttribute('aria-label')))
    /** Il nome scritto sopra i quadratini. */
    const written = (choice: Choice) => page.getByRole('radiogroup', { name: choice, exact: true }).evaluate((row) => row.previousElementSibling?.querySelector('b')?.textContent)
    const hex = (choice: Choice) => page.getByRole('radiogroup', { name: choice, exact: true }).locator('[style]').evaluateAll((all) => all.map((one) => getComputedStyle(one).getPropertyValue('--tint')))

    for (const row of ['Principale', 'Secondario'] as const) assert.deepEqual(await hex(row), COLORS.map(([, value]) => value), row)
    assert.deepEqual(await namesOf(page, 'Principale'), ['Verde', 'Arancio, già scelto nell’altra riga', 'Blu', 'Lampone', 'Viola', 'Verde scuro'])
    assert.deepEqual([await written('Principale'), await written('Secondario')], ['Verde', 'Arancio'])
    assert.deepEqual([await off('Principale'), await off('Secondario')], [['Arancio, già scelto nell’altra riga'], ['Verde, già scelto nell’altra riga']])

    // quello spento non si prende, né con il mouse né con le frecce: da Verde, saltando Arancio, si va a Blu
    await option(page, 'Principale', 'Arancio, già scelto nell’altra riga').click({ force: true })
    assert.equal((await chosen(page)).Principale, 'Verde')
    await options(page, 'Principale').first().focus()
    await page.keyboard.press('ArrowRight')
    assert.equal((await chosen(page)).Principale, 'Blu')
    assert.deepEqual([await off('Principale'), await off('Secondario')], [['Arancio, già scelto nell’altra riga'], ['Blu, già scelto nell’altra riga']])
    await option(page, 'Secondario', 'Verde').click()
    assert.deepEqual([await written('Principale'), await written('Secondario')], ['Blu', 'Verde'])
    await signShows(page, '#225787', '#008577')

    // ogni coppia di colori diversi si può scegliere
    for (const [name] of COLORS.slice(1)) if (name !== 'Blu') {
      await option(page, 'Secondario', name).click()
      assert.equal(await written('Secondario'), name)
      assert.deepEqual(await off('Principale'), [`${name}, già scelto nell’altra riga`])
    }
  })
})

test('PA-23, PA-26, SC-189: l’avatar è femminile o maschile, e accanto a «Crea partita» si legge che cosa poi non si cambia', async () => {
  await withNewGame(async (page) => {
    assert.deepEqual(await namesOf(page, 'Avatar'), ['Femminile', 'Maschile'])
    const words = await where(page.getByText(FOR_GOOD, { exact: true })), last = await where(create(page))
    assert.ok(words.x + words.width <= last.x, 'la frase non è accanto al pulsante')
    assert.ok(Math.abs(words.y + words.height / 2 - last.y - last.height / 2) < 4)
  })
})

test('PA-24, PA-25, SC-189: tre difficoltà, con Medio già scelto; la ⓘ dice in percentuale le tre cose che cambiano, e la colonna di quella scelta è gialla', async () => {
  await withNewGame(async (page) => {
    assert.deepEqual(await namesOf(page, 'Difficoltà'), ['Facile', 'Medio', 'Difficile'])
    const open = async (): Promise<string[][]> => {
      await button(page, 'Che cosa vuol dire: Difficoltà').click()
      return page.getByRole('table').getByRole('row').evaluateAll((rows) => rows.map((row) => [...(row as HTMLTableRowElement).cells].map((cell) => cell.innerText.trim())))
    }
    assert.deepEqual(await open(), [
      ['', 'Facile', 'Medio', 'Difficile'],
      ['Pazienza dei clienti', '+30%', 'normale', '−25%'],
      ['Spese di ogni giorno', '−25%', 'normale', '+25%'],
      ['Prezzi accettati', '+10%', 'normale', '−10%'],
    ])
    assert.equal(await page.getByRole('table').locator('.chosen').innerText(), 'Medio')
    // si apre sopra i tre tasti, e si vede tutta anche nella finestra più piccola
    for (const [width, height] of [[1152, 620], [1440, 900]]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(300)
      const table = await where(page.getByRole('table')), keys = await where(page.getByRole('radiogroup', { name: 'Difficoltà', exact: true }))
      assert.ok(table.x > 0 && table.y > 0 && table.x + table.width < width && table.y + table.height < keys.y, `a ${width} × ${height}: ${JSON.stringify({ table, keys })}`)
    }
    await page.keyboard.press('Escape')
    await option(page, 'Difficoltà', 'Facile').click()
    await open()
    assert.equal(await page.getByRole('table').locator('.chosen').innerText(), 'Facile')
  })
})

test('SC-165, SC-167: tutto si sceglie anche con la tastiera, e Invio crea la partita', async () => {
  await withNewGame(async (page) => {
    await page.keyboard.type('Via Roma')
    for (const [name, key, then] of [['Mela', 'ArrowRight', 'Carota'], ['Verde', 'ArrowLeft', 'Verde scuro'], ['Arancio', 'ArrowDown', 'Blu'], ['Maschile', 'ArrowUp', 'Femminile'], ['Medio', 'ArrowLeft', 'Facile']]) {
      await page.keyboard.press('Tab')
      assert.equal(await focused(page), name)
      await page.keyboard.press(key)
      assert.equal(await focused(page), then)
    }
    // ciò che si è scelto con Tab ha un bordo ben visibile
    assert.match(await option(page, 'Difficoltà', 'Facile').locator('span').first().evaluate((node) => getComputedStyle(node).outline), /solid 3px/)
    await page.keyboard.press('Tab')
    assert.equal(await focused(page), 'Che cosa vuol dire: Difficoltà')
    await page.keyboard.press('Tab')
    assert.equal(await focused(page), 'Crea partita')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await inShop(page)
    const { shop, symbol, main, second, avatar, difficulty } = await startOf(page)
    assert.deepEqual({ shop, symbol, main, second, avatar, difficulty }, { shop: 'Via Roma', symbol: 3, main: 29, second: 26, avatar: 0, difficulty: 'easy' })
  })
})

test('SC-22: finché la nuova insegna non è pronta resta quella di prima, e una lettera dopo l’altra vale l’ultima', async () => {
  await withNewGame(async (page) => {
    await signShows(page, '>3<')
    const image = signImage(page), before = await image.getAttribute('src')
    // da adesso ogni immagine ci mette tre decimi di secondo
    await page.evaluate(() => {
      const decode = HTMLImageElement.prototype.decode
      HTMLImageElement.prototype.decode = function () { return new Promise((done, failed) => setTimeout(() => { decode.call(this).then(done, failed) }, 300)) }
    })
    await nameField(page).pressSequentially('Roma', { delay: 20 })
    assert.equal(await image.getAttribute('src'), before)
    await signShows(page, 'Roma')
    assert.notEqual(await image.getAttribute('src'), before)
  })
})

test('SC-22: «Menu» riporta al menu; se intanto da un’altra scheda si è usciti, tornando qui si rivede l’accesso, e poi il menu', async () => {
  await withNewGame(async (page, { username, password }) => {
    await button(page, 'Menu').click()
    await inMenu(page).waitFor()
    await button(page, 'Nuova partita').click()
    await nameField(page).waitFor()

    const other = await page.context().newPage()
    await other.goto('/dev/entry')
    await inMenu(other).click()
    await button(other, 'Accedi').waitFor()
    await other.close()
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await button(page, 'Accedi').waitFor()
    assert.equal(await nameField(page).count(), 0)
    await writeSignIn(page, username, password)
    await button(page, 'Accedi').click()
    await inMenu(page).waitFor()
  }, undefined, /401/)
})

test('SC-22: andando e tornando da «Nuova partita» non resta occupata nessuna scheda grafica, né un’immagine in memoria', async () => {
  await withNewGame(async (page) => {
    await startCounting(page)
    await inMenu(page).waitFor()
    const before = await whatRuns(page)
    assert.equal(before.graphics, 0)
    for (let times = 1; times <= 2; times++) {
      await button(page, 'Nuova partita').click()
      await nameField(page).pressSequentially('Roma')
      // qui l'insegna è quella vera, e la disegna la scheda grafica
      await signImage(page).and(page.locator('[src]')).waitFor()
      assert.equal((await graphicsCards(page)).held, 1)
      await button(page, 'Menu').click()
      await inMenu(page).waitFor()
      assert.equal((await graphicsCards(page)).held, 0, `tornando al menu per la ${times}ª volta la scheda grafica è ancora occupata`)
    }
    assert.deepEqual(await whatRuns(page), before)
    assert.equal(await imagesKept(page), 0)
  }, '/')
})
