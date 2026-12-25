// I pezzi comuni dell'interfaccia in /dev/ui, uno per uno, con il mouse e con la tastiera.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'

/** La pagina dei pezzi, quando ha finito di comparire: prima non c'è niente da scegliere con Tab. */
const withParts = (run: (page: Page) => Promise<void>): Promise<void> => withPage('/dev/ui', async (page) => {
  await page.getByRole('heading', { name: 'I pezzi dell’interfaccia' }).waitFor()
  await run(page)
})
const button = (page: Page, name: string | RegExp): Locator => page.getByRole('button', { name, exact: true })
/** Che cosa è scelto adesso: il nome del pulsante o della casella, o «niente». */
const chosen = (page: Page): Promise<string> => page.evaluate(() => {
  const now = document.activeElement
  if (!now || now === document.body) return 'niente'
  return now.getAttribute('aria-label') ?? (now instanceof HTMLInputElement ? now.labels?.[0]?.textContent : now.textContent) ?? now.tagName
})
/** Mette il cursore in mezzo a ciò che è scritto: sul Mac il tasto Home non lo sposta. */
const caretAt = (field: Locator, at: number): Promise<void> => field.evaluate((node, place) => {
  const input = node as HTMLInputElement
  input.focus()
  input.setSelectionRange(place, place)
}, at)
/** Va avanti con Tab finché arriva lì. */
async function tabTo(page: Page, name: string): Promise<void> {
  for (let presses = 0; presses < 40; presses++) {
    await page.keyboard.press('Tab')
    if (await chosen(page) === name) return
  }
  assert.fail(`con Tab non si arriva a «${name}»`)
}
const where = async (thing: Locator) => await thing.boundingBox() ?? assert.fail('non si vede')
/** Quante volte si è premuto uno dei pulsanti della prima scheda. */
const presses = async (page: Page): Promise<number> => Number((await page.getByTestId('presses').innerText()).replace('Premuti ', ''))

test('i pezzi comuni: un pulsante spento resta al suo posto, dice perché accanto e non si preme in nessun modo', async () => {
  await withParts(async (page) => {
    const buy = button(page, 'Compra per 480 €')
    assert.equal(await buy.getAttribute('aria-disabled'), 'true')
    // il motivo è scritto lì di fianco, e chi legge ad alta voce lo dice insieme al nome
    const reason = page.getByText('Ti mancano 120 €')
    assert.equal(await buy.getAttribute('aria-describedby'), await reason.getAttribute('id'))
    const at = await where(buy), told = await where(reason)
    assert.ok(told.x > at.x + at.width && told.x < at.x + at.width + 20 && Math.abs(told.y + told.height / 2 - at.y - at.height / 2) < 4, 'il motivo non è accanto')
    await buy.click({ force: true })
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
    await tabTo(page, 'Sposta')
    assert.equal(await outline(), 'solid 3px')
    await page.keyboard.press('Enter')
    assert.deepEqual([await presses(page), await chosen(page)], [2, 'Sposta'])
  })
})

test('i pezzi comuni: mentre si aspetta, il pulsante premuto si spegne e dice che cosa succede; poi torna com’era', async () => {
  await withParts(async (page) => {
    await tabTo(page, 'Accedi')
    await page.keyboard.press('Enter')
    const waiting = button(page, 'Entro…')
    assert.equal(await waiting.getAttribute('aria-disabled'), 'true')
    await page.keyboard.press('Enter')
    await waiting.click({ force: true })
    assert.equal(await presses(page), 1)
    await button(page, 'Accedi').waitFor()
    // chi usa la tastiera è ancora lì
    assert.equal(await chosen(page), 'Accedi')
  })
})

test('i pezzi comuni: il messaggio di una casella sta sotto di lei, e quando se ne va non si muove niente', async () => {
  await withParts(async (page) => {
    const email = page.getByLabel('Email'), password = page.getByLabel('Password', { exact: true })
    const message = page.getByText('Manca la fine: per esempio .it o .com.')
    assert.equal(await email.getAttribute('aria-invalid'), 'true')
    assert.equal(await email.evaluate((node) => document.getElementById(node.getAttribute('aria-describedby') ?? '')?.textContent), await message.innerText())
    const box = await where(email), said = await where(message), below = await where(password)
    assert.ok(said.y >= box.y + box.height && said.y < below.y, 'il messaggio non è fra la sua casella e quella dopo')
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

test('i pezzi comuni: la ⓘ si legge passandoci sopra o con un clic, ed Esc la chiude', async () => {
  await withParts(async (page) => {
    const info = button(page, 'Che cosa vuol dire: Attrattiva'), text = page.getByText(/^Quanta gente ha voglia di entrare/)
    assert.equal(await text.count(), 0)
    await info.hover()
    await text.waitFor()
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
    await button(page, 'Vendi').click()
    const sell = button(page, /^Vendi per/)
    assert.equal(await button(page, 'Vendi').count(), 0)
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
    await button(page, 'Vendi').click()
    const sell = button(page, /^Vendi per/), cancel = button(page, 'Annulla'), before = [await where(sell), await where(cancel)]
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
    await tabTo(page, 'Mostra la password')
    await squeeze()
    assert.equal(await chosen(page), 'Mostra la password')
  })
})

test('i numeri di SC-170: barre, scheda, tablet, miniature e categorie hanno le misure giuste, e in mezzo crescono poco alla volta', async () => {
  await withParts(async (page) => {
    const measure = async (width: number, height: number) => {
      await page.setViewportSize({ width, height })
      return page.evaluate(() => ['bar-top', 'bar-bottom', 'card', 'tablet-width', 'tablet-height', 'miniature', 'categories'].map((name) => {
        const probe = document.createElement('div')
        probe.style.cssText = `position:fixed;width:var(--spacing-${name})`
        document.body.append(probe)
        const { width } = probe.getBoundingClientRect()
        probe.remove()
        return Math.round(width)
      }))
    }
    assert.deepEqual(await measure(1152, 620), [44, 56, 300, 1106, 595, 80, 180])
    assert.deepEqual(await measure(1280, 720), [44, 56, 340, 1165, 662, 100, 190])
    assert.deepEqual(await measure(1920, 1080), [44, 56, 380, 1728, 972, 130, 230])
    // a metà strada, a metà fra le due misure
    assert.deepEqual(await measure(1216, 670), [44, 56, 320, 1136, 629, 90, 185])
    assert.deepEqual(await measure(1600, 900), [44, 56, 360, 1447, 817, 115, 210])
    // oltre l'ultima non si cresce più
    assert.deepEqual(await measure(2560, 1440), [44, 56, 380, 1728, 972, 130, 230])
  })
})

/** La stessa cosa con la pagina com'è, con la conferma e la ⓘ aperte, e con l'avviso davanti. */
async function inEveryState(page: Page, look: (state: string) => Promise<void>): Promise<void> {
  await look('la pagina')
  await page.getByLabel('Intanto arriva un cliente').click()
  await button(page, 'Vendi').click()
  await page.getByText('C’è un cliente davanti').waitFor()
  await button(page, 'Che cosa vuol dire: Attrattiva').click()
  await button(page, 'Leggi nel manuale').waitFor()
  await look('la conferma e la ⓘ')
  await page.keyboard.press('Escape')
  await button(page, 'Mostra un avviso').click()
  await page.getByRole('alertdialog').waitFor()
  await look('l’avviso')
}

test('i numeri di SC-171: nessuna scritta dei pezzi comuni è più piccola di 14, e nessun pulsante più basso di 32', async () => {
  await withParts(async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    await inEveryState(page, async (state) => {
      // il segnaposto di Next in sviluppo sta in una sua ombra, e qui non si conta
      const wrong = await page.evaluate(() => [...document.body.querySelectorAll('*')].flatMap((node) => {
        const box = node.getBoundingClientRect(), style = getComputedStyle(node)
        if (!box.width || !box.height || style.visibility === 'hidden') return []
        const said = `${node.tagName} «${(node.textContent ?? '').slice(0, 30)}»`
        return [
          ...([...node.childNodes].some((inside) => inside.nodeType === 3 && inside.nodeValue?.trim()) && parseFloat(style.fontSize) < 14 ? [`${said}: scritta alta ${style.fontSize}`] : []),
          ...(node.tagName === 'BUTTON' && (box.height < 32 || box.width < 32) ? [`${said}: pulsante ${box.width} × ${box.height}`] : []),
        ]
      }))
      assert.deepEqual(wrong, [], state)
    })
  })
})

test('i pezzi comuni: con ogni testo più lungo di un terzo non si taglia niente, nemmeno nella finestra più piccola', async () => {
  await withParts(async (page) => {
    await page.setViewportSize({ width: 1152, height: 620 })
    await inEveryState(page, async (state) => {
      const out = await page.evaluate(() => {
        // ogni frase cresce di un terzo con parole sue, come passando da una lingua all'altra
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), kept: [Text, string][] = []
        while (walk.nextNode()) {
          const text = walk.currentNode as Text, now = text.nodeValue ?? ''
          if (!now.trim() || text.parentElement?.closest('script, style')) continue
          kept.push([text, now])
          text.nodeValue = `${now} ${now.slice(0, Math.ceil(now.length / 3))}`
        }
        const wrong = [...document.body.querySelectorAll('button, label, p, h1, h2, h3, dt, dd, li')].flatMap((node) => {
          const box = node.getBoundingClientRect(), around = node.closest('section, [role=dialog], [role=alertdialog] > div')?.getBoundingClientRect()
          if (!box.width || getComputedStyle(node).visibility === 'hidden') return []
          const inside = !around || (box.left >= around.left && box.right <= around.right + 0.5 && box.bottom <= around.bottom + 0.5)
          return node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1 && inside ? [] : [`${node.tagName} «${(node.textContent ?? '').slice(0, 40)}»`]
        })
        for (const [text, before] of kept) text.nodeValue = before
        return wrong
      })
      assert.deepEqual(out, [], state)
    })
  })
})

test('la lingua: cambia subito tutto ciò che si vede, anche a metà di una conferma, e al ritorno è ancora quella', async () => {
  await withParts(async (page) => {
    const lang = () => page.evaluate(() => document.documentElement.lang)
    assert.equal(await lang(), 'it')
    await button(page, 'Vendi').click()
    await button(page, 'Annulla').waitFor()
    assert.match(await button(page, /^Vendi per/).innerText(), /^Vendi per \d+\s€$/)
    await button(page, 'English').click()
    await button(page, 'Cancel').waitFor()
    assert.equal(await button(page, 'Annulla').count(), 0)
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
