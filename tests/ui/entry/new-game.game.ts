// «Nuova partita» nella pagina del gioco, con il mouse e con la tastiera. Frasi, colori, ordine e misure sono riscritti qui a mano dai capitoli
// 1, 8 e 9.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { graphicsCards, startCounting, whatRuns } from '../what-runs'
import { button, inMenu, writeSignIn } from './entry-page'
import { chosen, create, imagesKept, inShop, nameField, namesOf, option, options, signImage, signShows, startOf, withNewGame, type Choice } from './new-game-page'

const RULE = 'Usa da 2 a 24 caratteri, con almeno una lettera o una cifra.'
const FOR_GOOD = 'Nome, simbolo e avatar poi non si cambiano.'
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
    assert.deepEqual(await chosen(page), { Simbolo: 'Mela', Principale: 'Verde', Secondario: 'Arancio', Avatar: 'Maschile' })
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
    await signShows(page, "Mercato di Sant'Anna", '>4<', '#225787', '#6b599b')

    await create(page).click()
    await inShop(page)
    for (const text of ['Chiuso', 'In pausa', '1.500 €']) await page.getByText(text, { exact: true }).waitFor()
    const { seed, game, ...rest } = await startOf(page)
    assert.deepEqual(rest, { shop: "Mercato di Sant'Anna", symbol: 3, main: 26, second: 28, avatar: 0, difficulty: 'normal' })
    assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32)
    assert.match(game, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})

test('PA-19: accanto al nome si legge perché «Crea partita» è spento; chi non ha ancora finito di scrivere non ha sbagliato', async () => {
  await withNewGame(async (page) => {
    // in grigio e senza segno, o in rosso con il segno
    const quiet = (text: string) => ({ text, color: 'rgb(70, 101, 105)', sign: false }), wrong = (text: string) => ({ text, color: 'rgb(170, 66, 13)', sign: true })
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

test('SC-22, SC-170: le scelte a sinistra e l’insegna a destra, larghe 480 e 700 a 1280, 430 e 620 a 1152; oltre 1920 × 1080 non crescono più', async () => {
  await withNewGame(async (page) => {
    const measure = async (width: number, height: number) => {
      await page.setViewportSize({ width, height })
      const name = await where(nameField(page)), sign = await where(signImage(page)), last = await where(create(page))
      assert.ok(sign.x >= name.x + name.width + 32, `${width}: l'insegna non è accanto alle scelte`)
      assert.ok(Math.abs(sign.width / sign.height - 3 / 2) < 0.01, `${width}: l'insegna è ${sign.width} × ${sign.height}`)
      // in basso a destra, sotto l'insegna
      assert.ok(Math.abs(last.x + last.width - sign.x - sign.width) < 1 && last.y >= sign.y + sign.height)
      return { left: Math.round(name.width), right: Math.round(sign.width), symbol: Math.round((await where(option(page, 'Simbolo', 'Mela'))).height) }
    }
    assert.deepEqual(await measure(1152, 620), { left: 430, right: 622, symbol: 52 })
    assert.deepEqual(await measure(1280, 720), { left: 480, right: 700, symbol: 57 })
    const full = await measure(1920, 1080), larger = await measure(2560, 1440)
    assert.deepEqual(full, { left: 560, right: 1104, symbol: 83 })
    assert.deepEqual(larger, full)
    // fra una misura e l'altra si cresce poco alla volta
    const between = await measure(1600, 900)
    assert.ok(between.left > 480 && between.left < 560 && between.symbol > 57 && between.symbol < 83, JSON.stringify(between))
  })
})

test('SC-22, SC-172: nella finestra più piccola si vede tutto senza scorrere, in italiano e in inglese; se non ci stesse, titolo e pulsanti restano fermi', async () => {
  await withNewGame(async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    for (const [language, name, last] of [['it', 'Nome del negozio', 'Crea partita'], ['en', 'Store name', 'Create game']] as const) {
      await page.evaluate((language) => localStorage.setItem('language', language), language)
      await page.reload()
      await button(page, language === 'it' ? 'Nuova partita' : 'New game').click()
      const input = page.getByLabel(name, { exact: true })
      // il nome più lungo, con le lettere più larghe, si legge tutto; con una di più c'è anche il motivo
      await input.fill('W'.repeat(24))
      assert.ok(await input.evaluate((node) => node.scrollWidth <= node.clientWidth), `${language}: il nome non ci sta`)
      await input.fill('W'.repeat(25))
      const box = await page.locator('form').evaluate((form) => [...form.querySelectorAll('*')].filter((node) => node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY === 'auto').length)
      assert.equal(box, 0, `${language}: qualcosa scorre`)
      const { y, height } = await where(page.getByRole('radiogroup', { name: 'Avatar' })), below = await where(button(page, last))
      assert.ok(y + height <= below.y && below.y + below.height <= 620, language)
    }
    // con più roba scorrono le scelte, e basta
    const title = page.getByRole('heading', { name: 'New game' }), first = await where(title)
    await page.addStyleTag({ content: '[role=radiogroup] { padding-bottom: 60px }' })
    const avatar = page.getByRole('radiogroup', { name: 'Avatar' })
    await avatar.scrollIntoViewIfNeeded()
    const now = await where(title), row = await where(avatar), below = await where(button(page, 'Create game'))
    assert.ok(now.y >= 0 && now.y <= first.y && below.y + below.height <= 620, 'il titolo o il pulsante non si vedono più')
    assert.ok(row.y > now.y + now.height && row.y < below.y, 'l’avatar non si raggiunge scorrendo')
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
    /** Il nome scritto accanto ai quadratini. */
    const written = (choice: Choice) => page.getByRole('radiogroup', { name: choice, exact: true }).evaluate((row) => row.nextElementSibling?.textContent)
    const hex = (choice: Choice) => page.getByRole('radiogroup', { name: choice, exact: true }).locator('[style]').evaluateAll((all) => all.map((one) =>
      `#${(getComputedStyle(one).backgroundColor.match(/\d+/g) ?? []).slice(0, 3).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`))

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
    assert.ok(words.x + words.width <= last.x && last.x - words.x - words.width < 40, 'la frase non è accanto al pulsante')
    assert.ok(Math.abs(words.y + words.height / 2 - last.y - last.height / 2) < 4)
  })
})

test('SC-165, SC-167: tutto si sceglie anche con la tastiera, e Invio crea la partita', async () => {
  await withNewGame(async (page) => {
    await page.keyboard.type('Via Roma')
    for (const [name, key, then] of [['Mela', 'ArrowRight', 'Carota'], ['Verde', 'ArrowLeft', 'Verde scuro'], ['Arancio', 'ArrowDown', 'Blu'], ['Maschile', 'ArrowUp', 'Femminile']]) {
      await page.keyboard.press('Tab')
      assert.equal(await focused(page), name)
      await page.keyboard.press(key)
      assert.equal(await focused(page), then)
    }
    // ciò che si è scelto con Tab ha un bordo ben visibile
    assert.match(await option(page, 'Avatar', 'Femminile').locator('span').evaluate((node) => getComputedStyle(node).outline), /solid 3px/)
    await page.keyboard.press('Tab')
    assert.equal(await focused(page), 'Crea partita')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Enter')
    await inShop(page)
    const { shop, symbol, main, second, avatar } = await startOf(page)
    assert.deepEqual({ shop, symbol, main, second, avatar }, { shop: 'Via Roma', symbol: 3, main: 29, second: 26, avatar: 0 })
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
