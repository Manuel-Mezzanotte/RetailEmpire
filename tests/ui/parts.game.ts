// I pezzi comuni dell'interfaccia in /dev/ui, uno per uno, con il mouse e con la tastiera.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { chosen, cutWhenLonger, hardToRead, lettered, settled, tabTo, tooSmall, where } from './looking'

/** La pagina dei pezzi, quando ha finito di comparire: prima non c'è niente da scegliere con Tab. */
const withParts = (run: (page: Page) => Promise<void>, expected?: RegExp): Promise<void> => withPage('/dev/ui', async (page) => {
  await page.getByRole('heading', { name: 'I pezzi dell’interfaccia' }).waitFor()
  await lettered(page)
  await run(page)
}, expected)
const button = (page: Page | Locator, name: string | RegExp): Locator => page.getByRole('button', { name, exact: true })
/** Un gruppo di mattoni («Tessere», «Segni, colori, caselle»), dal suo titolo. */
const group = (page: Page, title: string): Locator => page.locator('section:not(.tile)').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
/** Un riquadro in fondo alla pagina, dove i pezzi fanno davvero qualcosa: alcuni si chiamano come i mattoni di sopra. */
const box = (page: Page, title: string): Locator => page.locator('section.tile').filter({ has: page.getByRole('heading', { name: title }) })
/** Tab riparte da lì: chi clicca un titolo non sceglie niente, ma il browser ricorda il punto. */
const startAt = (place: Locator): Promise<void> => place.getByRole('heading').click()
/** Mette il cursore in mezzo a ciò che è scritto: sul Mac il tasto Home non lo sposta. */
const caretAt = (field: Locator, at: number): Promise<void> => field.evaluate((node, place) => {
  const input = node as HTMLInputElement
  input.focus()
  input.setSelectionRange(place, place)
}, at)
/** Quante volte si è premuto uno dei pulsanti della prima scheda. */
const presses = async (page: Page): Promise<number> => Number((await page.getByTestId('presses').innerText()).replace('Premuti ', ''))

test('i pezzi comuni: un pulsante spento resta al suo posto, dice perché accanto e non si preme in nessun modo', async () => {
  await withParts(async (page) => {
    const buttons = box(page, 'Pulsanti'), buy = button(buttons, 'Compra per 480 €')
    assert.equal(await buy.getAttribute('aria-disabled'), 'true')
    // il motivo è scritto lì di fianco, e chi legge ad alta voce lo dice insieme al nome
    const reason = buttons.getByText('Ti mancano 120 €')
    assert.equal(await buy.getAttribute('aria-describedby'), await reason.getAttribute('id'))
    const at = await where(buy), told = await where(reason)
    assert.ok(told.x > at.x + at.width && told.x < at.x + at.width + 20 && Math.abs(told.y + told.height / 2 - at.y - at.height / 2) < 4, 'il motivo non è accanto')
    await buy.click({ force: true })
    await startAt(buttons)
    await tabTo(page, 'Compra per 480 €')
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    assert.equal(await presses(page), 0)
  })
})

test('i pezzi comuni: dopo un clic nessun pulsante resta scelto; scelto con Tab ha un bordo ben visibile, e Invio lo preme', async () => {
  await withParts(async (page) => {
    const outline = () => button(page, 'Sposta').evaluate((node) => { const { outlineStyle, outlineWidth } = getComputedStyle(node); return `${outlineStyle} ${outlineWidth}` })
    await button(page, 'Sposta').click()
    assert.deepEqual([await presses(page), await chosen(page)], [1, 'niente'])
    assert.match(await outline(), /^none/)
    // così Spazio non lo preme una seconda volta
    await page.keyboard.press('Space')
    assert.equal(await presses(page), 1)
    await startAt(box(page, 'Pulsanti'))
    await tabTo(page, 'Sposta')
    assert.equal(await outline(), 'solid 3px')
    await page.keyboard.press('Enter')
    assert.deepEqual([await presses(page), await chosen(page)], [2, 'Sposta'])
  })
})

test('STILE-E: un pulsante si preme ovunque lo si veda, dall’orlo in alto fino allo spessore in basso, anche se premuto si abbassa', async () => {
  await withParts(async (page) => {
    const buttons = box(page, 'Pulsanti'), one = button(buttons, 'Ordina merce')
    await one.scrollIntoViewIfNeeded()
    const { x, y, width, height } = await where(one)
    // sotto ci sono 6 punti di spessore (7 il blu), e una mano tiene premuto per un decimo di secondo: intanto il pulsante è già sceso
    let wanted = 0
    for (const at of [1, 3, height / 2, height - 1, height + 2, height + 5]) {
      await page.mouse.move(x + width / 2, y + at)
      await page.mouse.down()
      await settled(page)
      await page.mouse.up()
      assert.equal(await presses(page), ++wanted, `a ${at} punti dall’alto non si preme`)
      await settled(page)
    }
    // e un punto più in là non è più lui
    await page.mouse.click(x + width / 2, y + height + 9)
    assert.equal(await presses(page), wanted)
  })
})

test('i pezzi comuni: mentre si aspetta, il pulsante premuto si spegne e dice che cosa succede; poi torna com’era', async () => {
  await withParts(async (page) => {
    const buttons = box(page, 'Pulsanti')
    await startAt(buttons)
    await tabTo(page, 'Accedi')
    await page.keyboard.press('Enter')
    const waiting = button(buttons, 'Entro…')
    assert.equal(await waiting.getAttribute('aria-disabled'), 'true')
    await page.keyboard.press('Enter')
    await waiting.click({ force: true })
    assert.equal(await presses(page), 1)
    await button(buttons, 'Accedi').waitFor()
    // chi usa la tastiera è ancora lì
    assert.equal(await chosen(page), 'Accedi')
  })
})

test('i pezzi comuni: il messaggio di una casella sta sotto di lei, e quando se ne va non si muove niente', async () => {
  await withParts(async (page) => {
    const email = page.getByLabel('Email'), password = page.getByLabel('Password', { exact: true })
    const message = page.getByText('Manca la fine: per esempio .it o .com.')
    await email.scrollIntoViewIfNeeded()
    assert.equal(await email.getAttribute('aria-invalid'), 'true')
    assert.equal(await email.evaluate((node) => document.getElementById(node.getAttribute('aria-describedby') ?? '')?.textContent), await message.innerText())
    const field = await where(email), said = await where(message), below = await where(password)
    assert.ok(said.y >= field.y + field.height && said.y < below.y, 'il messaggio non è fra la sua casella e quella dopo')
    await email.fill('marta@esempio.it')
    await message.waitFor({ state: 'detached' })
    assert.equal(await email.getAttribute('aria-invalid'), 'false')
    assert.deepEqual(await where(password), below)
  })
})

test('i pezzi comuni: l’occhio fa vedere la password, e chi stava scrivendo resta nella casella con il cursore dov’era', async () => {
  await withParts(async (page) => {
    const password = page.getByLabel('Password', { exact: true })
    assert.equal(await password.getAttribute('type'), 'password')
    await caretAt(password, 4)
    await page.keyboard.type('mia ')
    await button(page, 'Mostra la password').click()
    assert.equal(await password.getAttribute('type'), 'text')
    assert.equal(await chosen(page), 'Password')
    await page.keyboard.type('bella ')
    assert.equal(await password.inputValue(), 'una mia bella password lunga')
    // la stessa cosa con la tastiera
    await page.keyboard.press('Tab')
    assert.equal(await chosen(page), 'Nascondi la password')
    await page.keyboard.press('Enter')
    assert.equal(await password.getAttribute('type'), 'password')
    assert.equal(await password.inputValue(), 'una mia bella password lunga')
  })
})

test('SC-08: la spiegazione non è in vista: si legge passando sulla ⓘ o con un clic, in due frasi al massimo, con il collegamento al manuale', async () => {
  await withParts(async (page) => {
    const info = button(page, 'Che cosa vuol dire: Attrattiva'), text = page.getByText(/^Quanta gente ha voglia di entrare/)
    assert.equal(await text.count(), 0)
    await info.hover()
    await text.waitFor()
    assert.ok((await text.innerText()).split(/(?<=\.)\s/).length <= 2, 'sono più di due frasi')
    // dal segno al testo si passa senza che si chiuda: dentro c'è il collegamento al manuale
    await button(page, 'Leggi nel manuale').hover()
    await page.waitForTimeout(400)
    await button(page, 'Leggi nel manuale').click()
    assert.equal(await page.getByTestId('manual').innerText(), 'Il manuale si è aperto 1 volte.')
    await page.mouse.move(5, 5)
    await text.waitFor({ state: 'detached' })
    await info.click()
    await text.waitFor()
    await page.mouse.move(5, 5)
    await page.waitForTimeout(400)
    assert.ok(await text.isVisible(), 'aperta con un clic resta aperta')
    await page.keyboard.press('Escape')
    await text.waitFor({ state: 'detached' })
    assert.equal(await chosen(page), 'niente')
  })
})

test('i pezzi comuni: la ⓘ vicina a un bordo si legge tutta, anche con la finestra più piccola che si può avere', async () => {
  await withParts(async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    const info = button(page, 'Che cosa vuol dire: Attrattiva'), text = page.getByText(/^Quanta gente ha voglia di entrare/)
    for (const corner of ['left:0;top:0', 'right:0;top:0', 'left:0;bottom:0', 'right:0;bottom:0', 'left:0;top:300px', 'right:0;top:300px']) {
      await info.evaluate((node, at) => { (node as HTMLElement).style.cssText = `position:fixed;z-index:10;${at}` }, corner)
      await info.hover()
      await text.waitFor()
      // si allunga il testo fino a due frasi da 160 caratteri più un terzo, come può diventare in un'altra lingua (SC-183)
      await text.evaluate((node) => { node.textContent = 'Quanta gente ha voglia di entrare '.repeat(7).slice(0, 214) })
      await page.waitForTimeout(200)
      const box = await text.evaluate((node) => {
        const popup = node.parentElement as HTMLElement, { left, top, right, bottom } = popup.getBoundingClientRect()
        return { left, top, right, bottom, cut: popup.scrollHeight > popup.clientHeight || popup.scrollWidth > popup.clientWidth }
      })
      const at = await where(info)
      assert.ok(box.left >= 0 && box.top >= 0 && box.right <= 1152 && box.bottom <= 620 && !box.cut, `${corner}: esce dalla finestra, ${JSON.stringify(box)}`)
      assert.ok(box.top >= at.y + at.height || box.bottom <= at.y || box.left >= at.x + at.width || box.right <= at.x, `${corner}: copre la sua ⓘ, ${JSON.stringify([box, at])}`)
      await page.mouse.move(576, 5)
      await text.waitFor({ state: 'detached' })
    }
  })
})

test('i pezzi comuni: con la tastiera nella ⓘ si entra con Invio, si apre il manuale e si torna dov’era', async () => {
  await withParts(async (page) => {
    await startAt(box(page, 'Spiegazione'))
    await tabTo(page, 'Che cosa vuol dire: Attrattiva')
    await page.keyboard.press('Enter')
    await page.getByText(/^Quanta gente ha voglia di entrare/).waitFor()
    await page.waitForFunction(() => document.activeElement?.textContent === 'Leggi nel manuale')
    await page.keyboard.press('Enter')
    assert.equal(await page.getByTestId('manual').innerText(), 'Il manuale si è aperto 1 volte.')
    await page.keyboard.press('Escape')
    await page.getByText(/^Quanta gente ha voglia di entrare/).waitFor({ state: 'detached' })
    assert.equal(await chosen(page), 'Che cosa vuol dire: Attrattiva')
  })
})

test('i pezzi comuni: la conferma prende il posto di ciò che c’era, segue la cifra e si paga quella scritta sul pulsante', async () => {
  await withParts(async (page) => {
    await page.getByLabel('Una nota').fill('da spostare')
    await page.getByLabel('Una nota').evaluate((node) => node.setAttribute('data-same', ''))
    await button(box(page, 'Conferma'), 'Vendi').click()
    const sell = button(page, /^Vendi per/)
    assert.equal(await button(box(page, 'Conferma'), 'Vendi').count(), 0)
    assert.equal(await page.getByLabel('Una nota').isVisible(), false)
    // mentre si legge il tempo corre: la cifra scende, nelle righe e sul pulsante
    const first = await sell.innerText()
    await page.waitForFunction((before) => ![...document.querySelectorAll('button')].some((node) => node.textContent === before), first)
    assert.equal(await sell.innerText(), `Vendi per ${await page.getByTestId('value').innerText()}`)
    const paid = await sell.evaluate((node) => { const text = node.textContent; (node as HTMLElement).click(); return text })
    assert.equal(await page.getByTestId('sold').innerText(), paid?.replace('Vendi', 'Venduto'))
    // sotto non si è perso niente: è proprio la casella di prima, non una rifatta, quindi anche una lista resta al suo punto
    assert.equal(await page.getByLabel('Una nota').inputValue(), 'da spostare')
    assert.equal(await page.getByLabel('Una nota').getAttribute('data-same'), '')
  })
})

test('i pezzi comuni: con la tastiera Esc annulla e riporta al pulsante di prima, Invio conferma, e tenerlo premuto non basta', async () => {
  await withParts(async (page) => {
    const sell = button(page, /^Vendi per/), sold = page.getByTestId('sold')
    await startAt(box(page, 'Conferma'))
    await tabTo(page, 'Vendi')
    // il tasto resta giù: il browser lo ripete, ma la conferma vuole una risposta sua
    await page.keyboard.down('Enter')
    await sell.waitFor()
    for (let times = 0; times < 5; times++) await page.keyboard.down('Enter')
    await page.keyboard.up('Enter')
    assert.ok(await sell.isVisible())
    assert.equal(await sold.count(), 0)
    await page.keyboard.press('Escape')
    await sell.waitFor({ state: 'detached' })
    assert.equal(await chosen(page), 'Vendi')
    // Invio su «Annulla», scelto con Tab, annulla
    await page.keyboard.press('Enter')
    await sell.waitFor()
    await page.keyboard.press('Tab')
    assert.equal(await chosen(page), 'Annulla')
    await page.keyboard.press('Enter')
    await sell.waitFor({ state: 'detached' })
    assert.equal(await sold.count(), 0)
    // senza scegliere niente, Invio preme il pulsante principale
    await page.keyboard.press('Enter')
    await sell.waitFor()
    await page.keyboard.press('Enter')
    await sold.waitFor()
    assert.match(await sold.innerText(), /^Venduto per 2\d\d\s€$|^Venduto per 300\s€$/)
  })
})

test('i pezzi comuni: se intanto non si può più fare, il pulsante della conferma si spegne, dice perché e non si muove', async () => {
  await withParts(async (page) => {
    await button(box(page, 'Conferma'), 'Vendi').click()
    const sell = button(page, /^Vendi per/), cancel = button(box(page, 'Conferma'), 'Annulla'), before = [await where(sell), await where(cancel)]
    await page.getByLabel('Intanto arriva un cliente').click()
    const reason = page.getByText('C’è un cliente davanti')
    await reason.waitFor()
    assert.equal(await sell.getAttribute('aria-disabled'), 'true')
    // il motivo sta sotto il pulsante che spiega, allineato al suo bordo destro: non sotto «Annulla»
    const told = await where(reason), spent = await where(sell), other = await where(cancel)
    assert.ok(Math.abs(told.x + told.width - spent.x - spent.width) < 1 && told.y >= spent.y + spent.height && told.y < spent.y + spent.height + 16, `il motivo non è sotto il suo pulsante: ${JSON.stringify([told, spent])}`)
    assert.ok(told.x > other.x + other.width / 2, `il motivo sembra di «Annulla»: ${JSON.stringify([told, other])}`)
    const after = [await where(sell), await where(cancel)]
    before.forEach((box, at) => assert.ok(Math.abs(box.x - after[at].x) < 1 && Math.abs(box.y - after[at].y) < 1, `si è spostato: ${JSON.stringify([box, after[at]])}`))
    await sell.click({ force: true })
    await page.getByRole('group', { name: 'Vendere Scaffale 2?' }).focus()
    await page.keyboard.press('Enter')
    assert.equal(await page.getByTestId('sold').count(), 0)
    await cancel.click()
    await sell.waitFor({ state: 'detached' })
  })
})

test('i pezzi comuni: un avviso a tutto schermo ferma tutto, Esc non lo chiude, e con la tastiera non se ne esce', async () => {
  await withParts(async (page) => {
    const notice = page.getByRole('alertdialog', { name: 'La partita è aperta in un’altra finestra.' })
    await button(page, 'Mostra un avviso').click()
    await notice.waitFor()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    assert.ok(await notice.isVisible(), 'Esc l’ha chiuso')
    // il mouse non arriva a ciò che sta sotto
    const under = await page.evaluate(() => { const box = [...document.querySelectorAll('button')].find((node) => node.textContent === 'Crea partita')?.getBoundingClientRect(); return box && [box.x + 5, box.y + 5] }) ?? assert.fail('sotto non c’è più niente')
    await page.mouse.click(under[0], under[1])
    assert.ok(await notice.isVisible())
    // Tab gira solo fra i suoi pulsanti
    const met = new Set<string>()
    for (let times = 0; times < 8; times++) {
      await page.keyboard.press('Tab')
      // dopo l'ultimo pulsante si passa per un segnaposto, che un attimo dopo riporta al primo
      await page.waitForFunction(() => document.activeElement?.closest('[role=alertdialog]'))
      met.add(await chosen(page))
    }
    assert.deepEqual([...met].sort(), ['Annulla', 'Continua qui'])
    await button(page, 'Continua qui').click()
    await notice.waitFor({ state: 'detached' })
    assert.equal(await presses(page), 1)
    // Invio, senza aver scelto niente, preme il principale
    await button(page, 'Mostra un avviso').click()
    await notice.waitFor()
    await page.keyboard.press('Enter')
    await button(page, 'Riprendo la partita…').waitFor()
    await notice.waitFor({ state: 'detached' })
    assert.equal(await presses(page), 2)
  })
})

test('i pezzi comuni: mentre uno dei due pulsanti aspetta il sito, non si preme nemmeno l’altro', async () => {
  await withParts(async (page) => {
    for (const [pressed, doing, spent] of [['Continua qui', 'Riprendo la partita…', 'Annulla'], ['Annulla', 'Torno al menu…', 'Continua qui']] as const) {
      await button(page, 'Mostra un avviso').click()
      const before = await presses(page)
      await button(page, pressed).click()
      await button(page, doing).waitFor()
      assert.equal(await button(page, spent).getAttribute('aria-disabled'), 'true', `«${spent}» è ancora acceso`)
      await button(page, spent).click({ force: true })
      await page.keyboard.press('Enter')
      // dopo un clic la tastiera resta nell'avviso: Tab non arriva alla pagina che sta sotto
      await page.keyboard.press('Tab')
      assert.ok(await page.evaluate(() => !!document.activeElement?.closest('[role=alertdialog]')), `dopo «${pressed}» con Tab si esce dall’avviso`)
      await page.getByRole('alertdialog').waitFor({ state: 'detached' })
      assert.equal(await presses(page), before + 1, `dopo «${pressed}» ha risposto anche altro`)
    }
  })
})

test('SC-193: una pagina che si è rotta una volta sola con «Riprova» torna, e intorno a lei niente è cambiato', async () => {
  await withParts(async (page) => {
    const said = page.getByText('Questa pagina si è fermata.')
    await page.getByLabel('Una nota').fill('resta qui')
    await button(page, 'Rompi la pagina').click()
    await said.waitFor()
    assert.equal(await page.getByLabel('Una nota').inputValue(), 'resta qui')
    await button(page, 'Sposta').click()
    assert.equal(await presses(page), 1)
    await button(page, 'Riprova').click()
    await button(page, 'Rompi la pagina').waitFor()
    assert.equal(await said.count(), 0)
  }, /questa pagina si è rotta apposta/)
})

test('la finestra: a 1151 × 620 compare l’avviso, a 1152 × 620 si gioca, e sotto non si è perso niente', async () => {
  await withParts(async (page) => {
    const notice = page.getByRole('alertdialog', { name: 'Risoluzione troppo bassa per giocare.' })
    await page.getByLabel('Una nota').fill('resta qui')
    await page.setViewportSize({ width: 1152, height: 620 })
    await page.getByText('La finestra è 1152 × 620.').waitFor()
    assert.equal(await notice.count(), 0)
    for (const size of [{ width: 1151, height: 620 }, { width: 1152, height: 619 }, { width: 1024, height: 576 }]) {
      await page.setViewportSize(size)
      await notice.waitFor()
      assert.match(await notice.innerText(), /Allarga la finestra o passa a schermo intero\./)
      await page.setViewportSize({ width: 1152, height: 620 })
      await notice.waitFor({ state: 'detached' })
    }
    assert.equal(await page.getByLabel('Una nota').inputValue(), 'resta qui')
  })
})

test('la finestra: se si stringe mentre c’è già un avviso se ne vede uno solo, e allargando si ritrova quello di prima', async () => {
  await withParts(async (page) => {
    const first = page.getByRole('alertdialog', { name: 'La partita è aperta in un’altra finestra.', includeHidden: true })
    const small = page.getByRole('alertdialog', { name: 'Risoluzione troppo bassa per giocare.' })
    await button(page, 'Mostra un avviso').click()
    await first.waitFor()
    await page.setViewportSize({ width: 1100, height: 620 })
    await small.waitFor()
    assert.equal(await first.isVisible(), false, 'sotto si vede ancora quello di prima')
    // Invio non preme un pulsante che non si vede
    await page.keyboard.press('Enter')
    await page.setViewportSize({ width: 1280, height: 720 })
    await small.waitFor({ state: 'detached' })
    assert.ok(await first.isVisible())
    assert.equal(await presses(page), 0)
    // e con la tastiera si riparte da lui, non dalla pagina che sta sotto
    for (const name of ['Annulla', 'Continua qui']) {
      await page.keyboard.press('Tab')
      assert.equal(await chosen(page), name)
    }
    // un'altra volta: adesso un pulsante era già scelto, e lo è ancora
    await page.setViewportSize({ width: 1100, height: 620 })
    await small.waitFor()
    await page.setViewportSize({ width: 1280, height: 720 })
    await small.waitFor({ state: 'detached' })
    assert.equal(await chosen(page), 'Continua qui')
  })
})

test('la finestra: dopo l’avviso chi scriveva riprende dal punto in cui era, e un pulsante premuto con il mouse non torna scelto', async () => {
  await withParts(async (page) => {
    const small = page.getByRole('alertdialog', { name: 'Risoluzione troppo bassa per giocare.' })
    const squeeze = async () => {
      await page.setViewportSize({ width: 1100, height: 620 })
      await small.waitFor()
      await page.setViewportSize({ width: 1280, height: 720 })
      await small.waitFor({ state: 'detached' })
    }
    const note = page.getByLabel('Una nota')
    await note.fill('scaffale a destra')
    await caretAt(note, 9)
    await squeeze()
    await page.keyboard.type('nuovo ')
    assert.equal(await note.inputValue(), 'scaffale nuovo a destra')
    // con il mouse: niente resta scelto, così Spazio non preme niente
    await button(page, 'Sposta').click()
    await squeeze()
    assert.equal(await chosen(page), 'niente')
    await page.keyboard.press('Space')
    assert.equal(await presses(page), 1)
    // con Tab: si torna su quello che si era scelto
    await startAt(box(page, 'Caselle'))
    await tabTo(page, 'Mostra la password')
    await squeeze()
    assert.equal(await chosen(page), 'Mostra la password')
  })
})

test('i numeri di SC-170: le barre e le finestrelle non cambiano mai; i margini della pagina grande si stringono solo in una finestra bassa', async () => {
  await withParts(async (page) => {
    const measure = async (width: number, height: number) => {
      await page.setViewportSize({ width, height })
      return page.evaluate(() => ['bar-top', 'bar-bottom', 'card', 'notices', 'opening', 'page-top', 'page-side', 'page-bottom', 'page-width', 'page-height'].map((name) => {
        const probe = document.createElement('div')
        probe.style.cssText = `position:fixed;width:var(--spacing-${name})`
        document.body.append(probe)
        const { width } = probe.getBoundingClientRect()
        probe.remove()
        return width
      }))
    }
    // le due barre; la scheda, gli avvisi, gli orari (SC-02); sopra, ai lati e sotto alla pagina grande; quanto può crescere, a 1920 × 1080
    assert.deepEqual(await measure(1152, 620), [44, 56, 432, 470, 560, 20, 14, 24, 1872, 1018])
    for (const [width, height] of [[1280, 720], [1440, 900], [1920, 1080], [2560, 1440]]) assert.deepEqual(await measure(width, height), [44, 56, 432, 470, 560, 28, 24, 34, 1872, 1018], `${width} × ${height}`)
  })
})

/** La stessa cosa con la pagina com'è, con la conferma e la ⓘ aperte, e con l'avviso davanti. */
async function inEveryState(page: Page, look: (state: string) => Promise<void>): Promise<void> {
  await look('la pagina')
  await page.getByLabel('Intanto arriva un cliente').click()
  await button(box(page, 'Conferma'), 'Vendi').click()
  await page.getByText('C’è un cliente davanti').waitFor()
  await button(page, 'Che cosa vuol dire: Attrattiva').click()
  await button(page, 'Leggi nel manuale').waitFor()
  await look('la conferma e la ⓘ')
  await page.keyboard.press('Escape')
  await button(page, 'Mostra un avviso').click()
  await page.getByRole('alertdialog').waitFor()
  await look('l’avviso')
}

test('i numeri di SC-171: nessuna scritta dei pezzi comuni è più piccola di 16, e nessun pulsante più basso di 32', async () => {
  await withParts(async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    await inEveryState(page, async (state) => {
      assert.deepEqual(await tooSmall(page), [], state)
    })
  })
})

test('i pezzi comuni: con ogni testo più lungo di un terzo non si taglia niente, nemmeno nella finestra più piccola', async () => {
  await withParts(async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    await inEveryState(page, async (state) => {
      assert.deepEqual(await cutWhenLonger(page), [], state)
    })
  })
})

/** I gruppi di mattoni che si premono, come si leggono nella pagina. */
const GROUPS = ['Tessere', 'Pulsanti', '«−, numero, +»', 'Tasti fra cui se ne sceglie uno', 'Immagini e merce', 'Segni, colori, caselle'] as const

test('SC-167: con Tab si arriva a ogni mattone che si preme, nell’ordine in cui si legge, e quello scelto ha un bordo ben visibile', async () => {
  await withParts(async (page) => {
    const lost: string[] = [], plain: string[] = []
    for (const title of GROUPS) {
      const place = group(page, title), pressable = place.locator('button, input'), many = await pressable.count()
      assert.ok(many > 0, `in «${title}» non c’è niente da premere`)
      await startAt(place)
      for (let at = 0; at < many; at++) {
        const one = pressable.nth(at), name = `${title} › ${await one.evaluate((node) => node.getAttribute('aria-label') ?? node.textContent)}`
        // una casella ha il suo bordo dentro, scuro e spesso 2,5; tutto il resto quello di SC-167, blu scuro, anche ciò che è già scelto
        const look = () => one.evaluate((node) => { const { outline, boxShadow } = getComputedStyle(node); return node.matches('input') ? /rgb\(29, 47, 77\) 0px 0px 0px 2\.5px/.exec(boxShadow)?.[0] : outline })
        await page.keyboard.press('Tab')
        if (!await one.evaluate((node) => node === document.activeElement)) lost.push(`${name}: invece si va su «${await chosen(page)}»`)
        else if (!['rgb(17, 81, 159) solid 3px', 'rgb(29, 47, 77) 0px 0px 0px 2.5px'].includes(await look() ?? '')) plain.push(`${name}: «${await look()}»`)
      }
    }
    assert.deepEqual({ lost, plain }, { lost: [], plain: [] })
  })
})

test('SC-167: con la tastiera i mattoni fanno la loro cosa, con Invio e con Spazio, e chi ha premuto resta lì', async () => {
  await withParts(async (page) => {
    const tiles = group(page, 'Tessere'), quantities = group(page, '«−, numero, +»'), keys = group(page, 'Tasti fra cui se ne sceglie uno'), marks = group(page, 'Segni, colori, caselle')
    const press = async (one: Locator, key: 'Enter' | 'Space') => {
      await one.focus()
      await page.keyboard.press(key)
      assert.ok(await one.evaluate((node) => node === document.activeElement), `dopo «${key}» non si è più lì`)
    }
    // una tessera scelta, e un posto vuoto: si scelgono e si lasciano
    for (const [name, first, then] of [['Scelta fino a 20', 'false', 'true'], ['Vuota', 'true', 'false']] as const) {
      await press(button(tiles, name), 'Enter')
      assert.equal(await button(tiles, name).getAttribute('aria-pressed'), first, name)
      await press(button(tiles, name), 'Space')
      assert.equal(await button(tiles, name).getAttribute('aria-pressed'), then, name)
    }
    // «+» e «−» valgono subito (SC-188), per un numero e per un prezzo
    const number = quantities.locator('b').first(), price = quantities.locator('.price-tag')
    await press(button(quantities, 'Uno in più').first(), 'Enter')
    await press(button(quantities, 'Uno in più').first(), 'Space')
    assert.deepEqual([await number.innerText(), await quantities.getByText('96 pezzi').count()], ['4', 3])
    await press(button(quantities, 'Uno in meno').first(), 'Enter')
    assert.equal(await number.innerText(), '3')
    await press(button(quantities, 'Costa di più').first(), 'Enter')
    assert.match(await price.innerText(), /^1,40\s€$/)
    // una pagina e una scelta: una sola alla volta, e chi legge ad alta voce sa quale
    const now = (place: Locator, which: string): Promise<string[]> => place.locator(`button[${which}]`).allInnerTexts()
    const pages = keys.getByRole('navigation', { name: 'Pagine' }), segments = keys.getByRole('group', { name: 'Quali avvisi' })
    assert.deepEqual([await now(pages, 'aria-current=page'), await now(segments, 'aria-pressed=true')], [['Ordina'], ['Da sistemare 3']])
    await press(button(pages, 'Prezzi'), 'Enter')
    await press(button(segments, 'Tutti'), 'Space')
    assert.deepEqual([await now(pages, 'aria-current=page'), await now(segments, 'aria-pressed=true')], [['Prezzi'], ['Tutti']])
    // un colore
    await press(button(marks, 'Colore 27'), 'Enter')
    assert.deepEqual(await marks.locator('.swatch[aria-pressed=true]').evaluateAll((all) => all.map((node) => node.getAttribute('aria-label'))), ['Colore 27'])
  })
})

test('SC-10: una tessera o un tasto spento non si preme in nessun modo, e il suo perché si legge fermando il mouse e lo sente chi non vede', async () => {
  await withParts(async (page) => {
    const spent = [
      [button(group(page, 'Tessere'), 'Spenta'), 'Non c’è niente da riportare'],
      [button(group(page, '«−, numero, +»'), 'Costa meno').nth(1), 'Più di così no'],
      [button(group(page, 'Tasti fra cui se ne sceglie uno'), 'Casse'), 'Con il prossimo livello'],
      [button(group(page, 'Immagini e merce'), /^Riso/), 'Vuole il frigo'],
      [button(group(page, 'Immagini e merce'), 'Riporta in magazzino'), 'Non c’è niente da riportare'],
    ] as const
    for (const [one, why] of spent) {
      assert.deepEqual(await one.evaluate((node) => [node.getAttribute('aria-disabled'), node.getAttribute('title'), document.getElementById(node.getAttribute('aria-describedby') ?? '')?.textContent]), ['true', why, why])
    }
    const price = group(page, '«−, numero, +»').locator('.price-tag'), before = await price.innerText(), chosenTab = group(page, 'Tasti fra cui se ne sceglie uno').getByRole('navigation', { name: 'Categorie' }).locator('[aria-current=page]')
    for (const one of [spent[1][0], spent[2][0]]) {
      await one.click({ force: true })
      await one.focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('Space')
    }
    assert.deepEqual([await price.innerText(), await chosenTab.innerText()], [before, 'Tutto'])
  })
})

test('STILE-E, SC-188: a 1 il meno diventa un cestino; il numero cresce e i due tasti restano dove sono', async () => {
  await withParts(async (page) => {
    const place = group(page, '«−, numero, +»'), icon = (one: Locator) => one.locator('svg').evaluate((node) => /lucide-(minus|trash)/.exec(node.getAttribute('class') ?? '')?.[1])
    const sizes = place.locator('.grid > .grid').filter({ has: page.locator('b') })
    // le quattro misure hanno lo stesso numero: si tiene d'occhio ognuna
    const keys = async () => Promise.all([0, 1, 2, 3].map(async (at) => [await where(button(sizes.nth(at), 'Uno in meno')), await where(button(sizes.nth(at), 'Uno in più'))]))
    const more = button(sizes.first(), 'Uno in più'), less = button(sizes.first(), 'Uno in meno')
    await more.scrollIntoViewIfNeeded()
    await more.hover()
    const first = await keys()
    assert.equal(await icon(less), 'minus')
    for (let times = 0; times < 118; times++) await more.click()
    assert.equal(await sizes.first().locator('b').innerText(), '120')
    await settled(page)
    assert.deepEqual(await keys(), first)
    for (let times = 0; times < 119; times++) await less.click()
    await settled(page)
    assert.deepEqual([await sizes.first().locator('b').innerText(), await icon(less), await keys()], ['1', 'trash', first])
  })
})

test('i pezzi comuni: una casella dice quante lettere restano, e una di troppo si vede non solo dal colore (AS-30)', async () => {
  await withParts(async (page) => {
    const place = group(page, 'Segni, colori, caselle'), name = page.getByLabel('Il nome dell’insegna'), used = place.getByText(/^\d+ su 24$/)
    const look = () => used.evaluate((node) => { const { color, fontWeight } = getComputedStyle(node); return `${color} ${fontWeight}` })
    await name.fill('Antica Bottega di Rovere')
    assert.deepEqual([await used.innerText(), await look()], ['24 su 24', 'rgb(81, 100, 138) 400'])
    await name.press('End')
    await page.keyboard.type('t')
    assert.deepEqual([await used.innerText(), await look()], ['25 su 24', 'rgb(207, 47, 59) 600'])
    // la scritta più lunga ci sta tutta, senza finire sotto il conto
    const room = await name.evaluate((node) => { const { paddingLeft, paddingRight } = getComputedStyle(node), { right } = node.getBoundingClientRect(); return { free: node.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight), end: right - parseFloat(paddingRight) } })
    assert.ok((await where(used)).x >= room.end, 'il conto sta sopra a ciò che si scrive')
  })
})

test('AS-21: ogni scritta dei pezzi comuni si legge sul suo fondo, anche nella conferma, nella ⓘ e nell’avviso', async () => {
  await withParts(async (page) => {
    await page.getByLabel('Email').scrollIntoViewIfNeeded()
    await inEveryState(page, async (state) => {
      await settled(page)
      assert.deepEqual(await hardToRead(page), [], state)
    })
  })
})

test('la lingua: cambia subito tutto ciò che si vede, anche a metà di una conferma, e al ritorno è ancora quella', async () => {
  await withParts(async (page) => {
    const lang = () => page.evaluate(() => document.documentElement.lang)
    assert.equal(await lang(), 'it')
    await button(box(page, 'Conferma'), 'Vendi').click()
    await button(box(page, 'Conferma'), 'Annulla').waitFor()
    assert.match(await button(page, /^Vendi per/).innerText(), /^Vendi per \d+\s€$/)
    await button(page, 'English').click()
    await button(page, 'Cancel').waitFor()
    assert.equal(await button(box(page, 'Conferma'), 'Annulla').count(), 0)
    assert.match(await button(page, /^Vendi per/).innerText(), /^Vendi per €\d+$/)
    assert.deepEqual([await lang(), await button(page, 'English').getAttribute('aria-pressed'), await button(page, 'Italiano').getAttribute('aria-pressed')], ['en', 'true', 'false'])
    await page.reload()
    await button(page, 'Show password').waitFor()
    assert.equal(await lang(), 'en')
  })
})

test('la lingua: chi ha il browser in inglese vede l’inglese dal primo istante', async () => {
  await withParts(async (page) => {
    // ciò che manda il server non contiene ancora nessuna parola: l'italiano non passa nemmeno per un attimo
    const sent = await page.evaluate(async () => (await fetch('/dev/ui')).text())
    assert.doesNotMatch(sent, /Mostra la password|Show password/)
    await page.addInitScript("Object.defineProperty(navigator, 'language', { get: () => 'de-DE' })")
    await page.reload()
    await button(page, 'Show password').waitFor()
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en')
  })
})
