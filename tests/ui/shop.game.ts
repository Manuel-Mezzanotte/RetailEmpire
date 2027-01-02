// La schermata del negozio, con la mappa piatta e le regole finte: le due barre, i comandi della vista, la pausa, i tasti (capitolo 8).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { chosen, redrawn, tabTo, where, whereStill } from './looking'
import { button, cell, close, inShop, open, point, status, withShopPage } from './shop-page'

const top = (page: Page): Locator => page.locator('header').first()
const tablet = (page: Page): Locator => page.getByRole('dialog', { name: 'Costruisci' })
/** Il pulsante della barra in basso: nel tablet ce n'è un altro con lo stesso nome. */
const build = (page: Page): Locator => button(page, 'Costruisci').last()
/** Le scritte di una voce dopo l'altra, da sinistra: quelle che si vedono. Ciò che è scritto solo per chi legge ad alta voce, gli XP e il giorno, sta in un punto. */
const words = (thing: Locator): Promise<string[]> => thing.evaluate((node) => [node, ...node.querySelectorAll('*')].flatMap((one) => {
  const { width, height } = one.getBoundingClientRect(), text = [...one.childNodes].filter((inside) => inside.nodeType === 3).map((inside) => inside.nodeValue).join('').replaceAll('\u00a0', ' ').trim()
  return text && width > 1 && height > 1 ? [text] : []
}))
/** L'ora che si legge nella barra in alto: «Sabato 11:24». */
const hour = (page: Page): Locator => top(page).getByText(/^\S+ \d\d:\d\d$/)
/** Il negozio com'è disegnato adesso, ridotto a un numero. Con il tempo fermo cambia solo se si muove la vista. */
const pictureNow = (page: Page): Promise<number> => page.locator('canvas').evaluate((canvas) => {
  const small = document.createElement('canvas')
  small.width = 320
  small.height = 180
  const ink = small.getContext('2d')
  ink?.drawImage(canvas as HTMLCanvasElement, 0, 0, 320, 180)
  return (ink?.getImageData(0, 0, 320, 180).data ?? new Uint8ClampedArray()).reduce((sum, value) => (sum * 31 + value) >>> 0, 7)
})
/** Lo stesso, quando ha finito di muoversi. */
async function picture(page: Page): Promise<number> {
  for (let before = await pictureNow(page), times = 0; times < 40; times++) {
    await page.waitForTimeout(70)
    const now = await pictureNow(page)
    if (now === before) return now
    before = now
  }
  return assert.fail('il negozio non sta mai fermo')
}
const isPaused = async (page: Page): Promise<boolean> => (await top(page).getByText('In pausa').count()) === 1
/** L'ora che si legge: i minuti di gioco dall'inizio del giorno. */
const clock = async (page: Page): Promise<number> => {
  const [, hours, minutes] = /(\d+):(\d+)/.exec(await top(page).innerText()) ?? assert.fail('non si legge l’ora')
  return Number(hours) * 60 + Number(minutes)
}

test('SC-01, SC-28: lo schermo è il negozio, con i numeri in alto, i pulsanti in basso nel mezzo e i comandi della vista in basso a sinistra', async () => {
  await inShop(async (page) => {
    const shop = page.locator('canvas')
    assert.deepEqual(await where(shop), { x: 0, y: 0, width: 1280, height: 720 })
    assert.deepEqual(await where(top(page)), { x: 0, y: 0, width: 1280, height: 44 })
    const bottom = await where(build(page).locator('..')), view = await where(button(page, 'Muri').locator('..'))
    // alti 56 con il loro spessore, che è di 6; e sotto si vede tutto
    const thick = await build(page).evaluate((node) => parseFloat(getComputedStyle(node).getPropertyValue('--thick')))
    assert.deepEqual([bottom.height + thick, thick], [56, 6])
    assert.ok(bottom.y + bottom.height + thick < 720 && bottom.y > 640, JSON.stringify(bottom))
    assert.ok(Math.abs(bottom.x + bottom.width / 2 - 640) < 1, `i pulsanti in basso non sono nel mezzo: ${JSON.stringify(bottom)}`)
    assert.ok(view.x < 20 && view.y + view.height > 700 && view.x + view.width < bottom.x, JSON.stringify(view))
    // in mezzo non c'è niente: da ogni parte si tocca il negozio
    const covered = await page.evaluate(() => {
      const found: string[] = []
      for (let x = 20; x < 1280; x += 60) for (let y = 60; y < 560; y += 50) {
        const there = document.elementFromPoint(x, y)
        // sul bordo sinistro, a metà, c'è il cassetto della pagina di sviluppo
        if (there?.tagName !== 'CANVAS' && !there?.closest('.fixed.top-1\\/2')) found.push(`${x},${y} ${there?.tagName} ${there?.textContent?.slice(0, 20)}`)
      }
      return found
    })
    assert.deepEqual(covered, [])
    // il tablet si apre sopra: il negozio è ancora lì sotto, e intorno si vede
    await build(page).click()
    const around = await whereStill(tablet(page))
    assert.deepEqual(await where(shop), { x: 0, y: 0, width: 1280, height: 720 })
    // i margini di SC-170: 28 sopra, 24 ai lati, 34 sotto
    assert.deepEqual(around, { x: 24, y: 28, width: 1232, height: 658 })
  })
})

test('SC-29: le voci della barra in alto stanno sempre nello stesso ordine, e alla fine c’è il «?»', async () => {
  await inShop(async (page) => {
    // SC-28: la campana con quanti avvisi sono da leggere e il segno del più grave, livello, punti sviluppo, saldo, ora, stato
    assert.deepEqual(await words(top(page)), ['3', '!', 'Livello 12', '4 PS', '36.480,00 €', 'Sabato 11:24', 'Aperto'])
    const help = await where(button(page, 'Manuale'))
    assert.ok(help.x + help.width > 1260, JSON.stringify(help))
    assert.ok((await where(button(page, 'Avvisi: 3 da leggere'))).x < 20)
  }, 'show=full')
  // il primo minuto di una partita nuova: senza punti sviluppo la voce non c'è
  await inShop(async (page) => {
    assert.deepEqual(await words(top(page)), ['Livello 1', '1.500,00 €', 'Lunedì 07:00', 'In pausa', 'Chiuso'])
  }, 'show=empty')
})

test('SC-194, SC-167: gli XP, il giorno e l’anno non sono in vista: si leggono fermando il mouse o arrivandoci con Tab, e chi legge ad alta voce li sente', async () => {
  await inShop(async (page) => {
    const level = top(page).locator('[data-item]').filter({ hasText: 'Livello 12' }), time = top(page).locator('[data-item]').filter({ hasText: 'Sabato 11:24' })
    const plain = (text: string | null): string => (text ?? '').replaceAll('\u00a0', ' ')
    for (const [voice, more] of [[level, '1.450 / 2.000 XP'], [time, 'giorno 34']] as const) {
      const said = voice.getByText(more, { exact: true }), isSeen = () => said.evaluate((node) => { const { width, height } = node.getBoundingClientRect(); return width > 20 && height > 15 && getComputedStyle(node).clipPath === 'none' })
      // fermando il mouse, e per chi legge ad alta voce: è scritto nella pagina, ma non si vede
      assert.deepEqual([plain(await voice.getAttribute('title')), await said.count(), await isSeen()], [more, 1, false])
      const before = await where(voice)
      // un clic non la sceglie: Spazio resta la pausa
      await voice.click()
      assert.deepEqual([await chosen(page), await isSeen()], ['niente', false])
      await page.locator('body').evaluate((body) => { body.tabIndex = -1; body.focus() })
      for (let presses = 0; presses < 12 && !await voice.evaluate((node) => node === document.activeElement); presses++) await page.keyboard.press('Tab')
      assert.ok(await isSeen(), `con Tab «${more}» non si legge`)
      const { x, y, width, height } = await where(said)
      assert.ok(x >= 0 && x + width <= 1280 && y >= before.y + before.height && y + height < 100, JSON.stringify({ x, y, width, height }))
      assert.deepEqual(await where(voice), before, 'la voce si è spostata')
      await page.keyboard.press('Tab')
      assert.equal(await isSeen(), false)
    }
  }, 'show=full')
})

test('SC-29: accanto ai punti sviluppo una ⓘ dice che cosa sono; senza punti non c’è nemmeno lei', async () => {
  const info = (page: Page): Locator => button(page, 'Che cosa vuol dire: Punti sviluppo')
  await inShop(async (page) => {
    const points = await where(top(page).getByText('4 PS')), sign = await where(info(page)), balance = await where(top(page).getByText('36.480,00 €'))
    assert.ok(sign.x >= points.x + 30 && sign.x + sign.width <= balance.x, JSON.stringify({ points, sign, balance }))
    await info(page).click()
    await page.getByText('Ne arrivano a ogni livello, e si mettono da parte per l’albero dello sviluppo.', { exact: true }).waitFor()
  }, 'show=full')
  await inShop(async (page) => { assert.equal(await info(page).count(), 0) }, 'show=empty')
})

test('AS-106: un livello nuovo si legge per quattro secondi sotto la barra, con i punti ricevuti, e con il tablet aperto nella sua testata; il gioco non si ferma', async () => {
  // manca uno scontrino al livello 13. Il 12, che è il primo ricevuto, non si annuncia
  await inShop(async (page) => {
    const news = page.getByRole('status').filter({ hasText: 'Livello' })
    await page.waitForTimeout(500)
    assert.equal(await news.count(), 0)
    await page.keyboard.press('Space')
    await news.waitFor({ timeout: 60_000 })
    const from = Date.now(), time = await words(hour(page))
    assert.deepEqual(await words(news), ['Livello 13', '+1 punto sviluppo'])
    await page.waitForTimeout(300)
    const { x, y, width } = await where(news)
    assert.ok(y >= 44 && y < 70 && Math.abs(x + width / 2 - 640) < 1, JSON.stringify({ x, y, width }))
    // ci si clicca attraverso
    assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [x + width / 2, y + 10] as const), 'CANVAS')
    // aprendo il tablet si legge ancora, nella sua testata
    await page.keyboard.press('1')
    await tablet(page).getByText('Livello 13').waitFor()
    assert.deepEqual(await words(news), ['Livello 13', '+1 punto sviluppo'])
    await page.waitForTimeout(300)
    const [inside, head] = [await where(news), await where(tablet(page).locator('header').first())]
    assert.ok(inside.y >= head.y && inside.y + inside.height <= head.y + head.height && inside.x + inside.width <= head.x + head.width, JSON.stringify({ inside, head }))
    await news.waitFor({ state: 'detached' })
    const lasted = Date.now() - from
    assert.ok(lasted > 3_000 && lasted < 6_000, `è durata ${lasted}`)
    await page.keyboard.press('Escape')
    assert.notDeepEqual(await words(hour(page)), time, 'il tempo si è fermato')
    await top(page).getByText('5 PS').waitFor()
    // e si sente, una volta sola
    assert.equal(await page.evaluate("window.sounds.filter((one) => one === 'play levelUp').length"), 1)
  }, 'xp=1998&sounds=written')
})

test('SC-30: in pausa lo si legge accanto all’ora e un filo chiaro corre intorno al negozio; «Premi Spazio» si legge solo finché il tempo non è mai partito', async () => {
  await inShop(async (page) => {
    const begin = page.getByText('Premi Spazio per cominciare', { exact: true }), thread = page.locator('.border-white\\/80')
    const time = await where(top(page).getByText(/^Mercoledì/)), paused = await where(top(page).getByText('In pausa'))
    assert.ok(paused.x > time.x && paused.x < time.x + time.width + 140, 'non è accanto all’ora')
    // lungo il bordo del negozio, che è tutta la finestra (SC-28)
    assert.deepEqual(await where(thread), { x: 0, y: 0, width: 1280, height: 720 })
    const told = await where(begin)
    assert.ok(told.y > 44 && told.y < 80 && Math.abs(told.x + told.width / 2 - 640) < 1, `non è sotto la barra: ${JSON.stringify(told)}`)
    // il filo non copre niente: ci si clicca attraverso
    assert.equal(await page.evaluate(() => document.elementFromPoint(1279, 300)?.tagName), 'CANVAS')

    await page.keyboard.press('Space')
    await button(page, 'Metti in pausa').waitFor()
    assert.deepEqual([await isPaused(page), await thread.count(), await begin.count()], [false, 0, 0])
    const before = await clock(page)
    await page.waitForFunction((then) => { const [, hours, minutes] = /(\d+):(\d+)/.exec(document.querySelector('header')?.textContent ?? '') ?? []; return Number(hours) * 60 + Number(minutes) > then }, before)

    await button(page, 'Metti in pausa').click()
    await button(page, 'Fai ripartire').waitFor()
    assert.deepEqual([await isPaused(page), await thread.count(), await begin.count()], [true, 1, 0])
    const stopped = await clock(page)
    await page.waitForTimeout(1_300)
    assert.equal(await clock(page), stopped, 'in pausa il tempo va avanti')
  })
})

test('PA-45: aprendo il tablet il tempo va avanti, e lì la pausa è a portata con il pulsante e con Spazio', async () => {
  await inShop(async (page) => {
    await page.keyboard.press('Space')
    await button(page, 'Metti in pausa').waitFor()
    await build(page).click()
    const inside = tablet(page), time = inside.getByText(/^\S+ \d\d:\d\d$/), before = await time.innerText()
    await page.waitForFunction((then) => !document.querySelector('[role=dialog]')?.textContent?.includes(then), before, { timeout: 3_000 })
    // qui «In pausa» non è scritto: lo dice il tasto (SC-30)
    await inside.getByRole('button', { name: 'Metti in pausa' }).click()
    await inside.getByRole('button', { name: 'Fai ripartire' }).waitFor()
    assert.equal(await inside.getByText('In pausa').count(), 0)
    await page.keyboard.press('Space')
    await inside.getByRole('button', { name: 'Metti in pausa' }).waitFor()
  })
})

test('SC-15, SC-32, SC-71: nel negozio si vede solo ciò che funziona già, e i pulsanti in basso sono quelli in cima al tablet', async () => {
  await inShop(async (page) => {
    const names = (within: Locator): Promise<string[]> => within.getByRole('button').evaluateAll((all) => all.map((node) => (node.getAttribute('aria-label') ?? node.textContent ?? '').replaceAll('\u00a0', ' ')))
    const screen = page.locator('.fixed.inset-0').first()
    // niente voci grigie, niente «presto»: l'ingranaggio c'è solo se ha che cosa aprire
    assert.deepEqual(await names(screen), ['Avvisi: 1 da leggere', 'Che cosa vuol dire: Punti sviluppo', '2.450,00 €', 'Aperto', 'Fai ripartire', 'Manuale', 'Muri', 'Fuori', 'Tu', 'Tutto il negozio', 'Costruisci', 'Prodotti3', 'Finanze'])
    assert.equal(await screen.locator('[aria-disabled=true], [disabled]').count(), 0)
    await build(page).click()
    const sections = await names(tablet(page).getByRole('navigation').first())
    assert.deepEqual(sections, ['Costruisci', 'Prodotti3', 'Finanze'])
    await tablet(page).getByRole('button', { name: 'Chiudi' }).click()
    assert.deepEqual(await names(build(page).locator('..')), sections)
  })
})

test('SC-03: si chiude con la ✕, con Esc e con un clic sul negozio vuoto, e di riquadri ce n’è sempre uno solo', async () => {
  await inShop(async (page) => {
    const card = page.getByRole('region', { name: 'Cassa 1' }), floor = () => page.mouse.click(650, 260)
    const opened = async (): Promise<string> => {
      await page.waitForTimeout(250)
      return [await tablet(page).count() ? 'tablet' : '', await page.locator('section[aria-labelledby]').count() ? 'scheda' : ''].filter(Boolean).join(' e ') || 'niente'
    }
    await build(page).click()
    assert.equal(await opened(), 'tablet')
    await tablet(page).getByRole('button', { name: 'Chiudi' }).click()
    assert.equal(await opened(), 'niente')
    await build(page).click()
    await page.keyboard.press('Escape')
    assert.equal(await opened(), 'niente')
    // intorno al tablet c'è il negozio: un clic lì lo chiude, e non arriva a ciò che sta sotto
    await build(page).click()
    await page.mouse.click(20, 200)
    assert.equal(await opened(), 'niente')

    await page.mouse.click(543, 450)
    await card.waitFor()
    assert.equal(await opened(), 'scheda')
    await page.keyboard.press('1')
    assert.equal(await opened(), 'tablet')
    await page.keyboard.press('Escape')
    assert.equal(await opened(), 'niente')
    for (const shut of [floor, () => page.keyboard.press('Escape'), () => card.getByRole('button', { name: 'Chiudi' }).click()]) {
      await page.mouse.click(543, 450)
      await card.waitFor()
      await shut()
      assert.equal(await opened(), 'niente')
    }
  })
})

test('ciò che si legge accanto al puntatore non passa sopra la scheda: se fra i due non c’è posto si gira dall’altra parte', async () => {
  await inShop(async (page) => {
    // un frigorifero che la scheda non arriva a coprire: se lo coprisse la vista scivolerebbe (AS-59), e sotto il mouse fermo ci sarebbe altro
    const { x, y } = await point(page, 11, 2), said = page.locator('.pointer-events-none.absolute.w-max')
    await said.getByText('Frigorifero a due porte 2').waitFor()
    assert.ok((await where(said)).x > x, 'senza scheda sta a destra del puntatore')
    // il mouse resta fermo dov'è: si sposta la scritta, appena la scheda le toglie il posto
    await page.mouse.click(x, y)
    const card = page.locator('section[aria-labelledby]')
    await card.waitFor()
    await redrawn(page)
    const { x: left, width } = await where(said)
    assert.ok(left + width < x && left + width < (await where(card)).x, `finisce a ${left + width}`)
    // chiusa la scheda torna al suo posto
    await page.keyboard.press('Escape')
    await redrawn(page)
    assert.ok((await where(said)).x > x)
  }, 'rules=real&game=full-plan')
})

test('SC-29: il saldo si clicca e apre il conto di oggi, anche se si stava guardando un altro giorno; il «?» è l’ultima voce', async () => {
  await inShop(async (page) => {
    const pays = top(page).getByRole('button', { name: /€$/ }), finance = page.getByRole('dialog', { name: 'Finanze' })
    assert.ok((await where(pays)).height >= 36)
    await pays.click()
    const today = finance.getByRole('heading', { name: /^Soldi di oggi, / })
    await today.waitFor()
    // si guarda ieri, si chiude: dal saldo si torna a oggi
    await finance.getByRole('button', { name: 'Il giorno prima' }).click()
    await finance.getByRole('heading', { name: /^Soldi di martedì, giorno 9$/ }).waitFor()
    await page.keyboard.press('Escape')
    await pays.click()
    await today.waitFor()
    await page.keyboard.press('Escape')
    const pause = await where(button(page, 'Fai ripartire')), help = await where(button(page, 'Manuale'))
    // il gioco è fermo: la pausa è gialla, e abbassata di 3 (STILE-E.md)
    assert.deepEqual([help.y + 3, help.width, help.height], [pause.y, pause.width, pause.height])
    assert.ok(help.x >= pause.x + pause.width && help.x + help.width <= 1280)
  }, 'rules=real&game=tenth-day')
})

test('SC-29: l’ingranaggio sta dopo la pausa e apre il tablet sulla pagina di chi ha aperto la partita; senza quella pagina non c’è (SC-15)', async () => {
  const gear = (page: Page): Locator => page.getByRole('button', { name: 'Impostazioni' }), settings = (page: Page): Locator => page.getByRole('dialog', { name: 'Impostazioni' })
  await inShop(async (page) => {
    const pause = await where(button(page, 'Fai ripartire')), { x, y, width, height } = await where(gear(page))
    assert.deepEqual([y + 3, height, width], [pause.y, pause.height, pause.width])
    assert.ok(x >= pause.x + pause.width && x + width <= 1280, JSON.stringify({ pause, x, width }))
    await gear(page).click()
    await settings(page).getByText('Qui sta la pagina «Partita».').waitFor()
    // le sezioni ci sono ancora, e nessuna è quella aperta: da qui si va dritti a «Costruisci»
    const sections = settings(page).getByRole('navigation').first()
    assert.deepEqual([await sections.getByRole('button').allInnerTexts(), await sections.locator('[aria-current]').count()], [['Costruisci', 'Prodotti\n3', 'Finanze'], 0])
    await sections.getByRole('button', { name: 'Costruisci' }).click()
    await tablet(page).waitFor()
    assert.equal(await settings(page).count(), 0)
    await page.keyboard.press('Escape')
    await gear(page).click()
    await settings(page).waitFor()
    await page.keyboard.press('Escape')
    await settings(page).waitFor({ state: 'detached' })
  }, 'settings=yes')
  await inShop(async (page) => {
    await button(page, 'Fai ripartire').waitFor()
    assert.equal(await gear(page).count(), 0)
  })
})

test('SC-03: un clic chiude il tablet solo se comincia e finisce fuori, con il tablet già aperto', async () => {
  await inShop(async (page) => {
    const stays = async (what: string): Promise<void> => {
      await page.waitForTimeout(250)
      assert.equal(await tablet(page).count(), 1, `il tablet si è chiuso: ${what}`)
    }
    // il tasto è già giù sul negozio quando il tablet si apre, sotto di lui o di fianco
    for (const [x, y] of [[650, 260], [20, 200]] as const) {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.keyboard.press('1')
      await whereStill(tablet(page))
      await page.mouse.up()
      await stays(`premuto in ${x}, ${y} prima di aprirlo`)
      await page.keyboard.press('Escape')
      await tablet(page).waitFor({ state: 'detached' })
    }
    // di un doppio clic su «Costruisci» il secondo cade già accanto al tablet
    await build(page).dblclick()
    await stays('con un doppio clic sul pulsante che lo apre')
    await page.keyboard.press('Escape')
    // si sceglie del testo e si lascia il mouse oltre il bordo, o il contrario
    await page.keyboard.press('1')
    const box = await whereStill(tablet(page)), inside = { x: box.x + 300, y: box.y + 200 }, outside = { x: 20, y: 200 }
    for (const [from, to] of [[inside, outside], [outside, inside]]) {
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x, to.y, { steps: 4 })
      await page.mouse.up()
      await stays(JSON.stringify({ from, to }))
    }
    await page.mouse.click(outside.x, outside.y)
    await tablet(page).waitFor({ state: 'detached' })
  })
})

test('SC-165, SC-34: ogni tasto fa la sua cosa, la stessa del suo pulsante', async () => {
  await inShop(async (page) => {
    // con «riduci movimento» i voli sono salti (AS-107), e così 0 riporta subito la vista com'era all'inizio
    const whole = await picture(page)
    const hold = async (key: string): Promise<void> => {
      await page.keyboard.down(key)
      await page.waitForTimeout(150)
      await page.keyboard.up(key)
    }
    for (const key of ['w', 's', 'a', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', '+', '=', '-']) {
      await hold(key)
      assert.notEqual(await pictureNow(page), whole, `«${key}» non muove la vista`)
      await page.keyboard.press('0')
      assert.equal(await picture(page), whole, `dopo «${key}», 0 non riporta la vista com’era`)
    }
    await page.keyboard.press('p')
    const owner = await picture(page)
    assert.notEqual(owner, whole)
    await button(page, 'Tutto il negozio').click()
    assert.equal(await picture(page), whole)
    await button(page, 'Tu').click()
    assert.equal(await picture(page), owner)
    await hold('q')
    const turned = await picture(page)
    assert.notEqual(turned, owner)
    await hold('e')
    await hold('e')
    assert.ok(![owner, turned].includes(await picture(page)), '«e» gira dalla stessa parte di «q»')

    const walls = button(page, 'Muri')
    await page.keyboard.press('m')
    assert.equal(await walls.getAttribute('aria-pressed'), 'true')
    await walls.click()
    assert.equal(await walls.getAttribute('aria-pressed'), 'false')
    await page.keyboard.press('v')
    assert.equal(await button(page, 'Fuori').getAttribute('aria-pressed'), 'true')
    await page.keyboard.press('v')
    assert.equal(await button(page, 'Fuori').getAttribute('aria-pressed'), 'false')
    await page.keyboard.press('Space')
    await button(page, 'Metti in pausa').waitFor()
    // tenuto giù, Spazio vale una volta sola
    await page.keyboard.down('Space')
    for (let times = 0; times < 6; times++) await page.keyboard.down('Space')
    await page.keyboard.up('Space')
    await button(page, 'Fai ripartire').waitFor()
    await page.waitForTimeout(400)
    assert.ok(await isPaused(page))
    // i tasti di ciò che arriva dopo non fanno niente
    const now = await picture(page)
    for (const key of ['c', '3', '4', '6', '7']) await page.keyboard.press(key)
    assert.equal(await picture(page), now)
    assert.equal(await page.getByRole('dialog').count(), 0)
    await page.keyboard.press('1')
    await tablet(page).waitFor()
    // da una sezione all'altra, con il tablet già aperto
    await page.keyboard.press('2')
    await page.getByRole('dialog', { name: 'Prodotti' }).waitFor()
    await page.keyboard.press('5')
    await page.getByRole('dialog', { name: 'Finanze' }).waitFor()
    assert.equal(await page.getByRole('dialog').count(), 1)
    // O è la finestrella dello stato, come il suo pulsante: con il tablet aperto ne prende il posto
    const opening = page.getByRole('region').filter({ has: page.getByRole('button', { name: /^Apri ora$|^Chiudi ora$/ }) })
    await page.keyboard.press('o')
    await opening.waitFor()
    assert.equal(await page.getByRole('dialog').count(), 0)
    await page.keyboard.press('o')
    await opening.waitFor({ state: 'detached' })
    // N è la campana: apre gli avvisi, e una seconda volta li chiude
    const notices = page.getByRole('region', { name: 'Avvisi' })
    await page.keyboard.press('n')
    await notices.waitFor()
    assert.equal(await page.getByRole('dialog').count(), 0)
    await page.keyboard.press('n')
    await notices.waitFor({ state: 'detached' })
  }, '', { reducedMotion: 'reduce' })
})

test('SC-166: con il tablet aperto le frecce e Pag scorrono la pagina e i tasti della vista tacciono; scrivendo valgono solo Invio ed Esc', async () => {
  await inShop(async (page) => {
    const shop = await picture(page), walls = button(page, 'Muri')
    await page.keyboard.press('1')
    // la pagina di adesso ci sta tutta: la si allunga, per avere che cosa scorrere
    const list = tablet(page).locator('ul').last()
    await list.evaluate((node) => { node.style.minHeight = '3000px' })
    const at = (): Promise<number> => list.evaluate((node) => (node.parentElement as HTMLElement).scrollTop)
    await page.keyboard.press('ArrowDown')
    const line = await at()
    await page.keyboard.press('PageDown')
    const far = await at()
    assert.ok(line > 20 && line < 80 && far > 400, `${line}, ${far}`)
    await page.keyboard.press('ArrowUp')
    assert.equal(await at(), far - line)
    await page.keyboard.press('PageUp')
    await page.keyboard.press('PageUp')
    assert.equal(await at(), 0)
    for (const key of ['w', 'a', 's', 'd', 'q', 'e', '+', '-', '0', 'p', 'm', 'g', 'r']) await page.keyboard.press(key, { delay: 40 })
    assert.equal(await picture(page), shop, 'sotto il tablet la vista si è mossa')
    assert.equal(await walls.getAttribute('aria-pressed'), 'false')

    // in una casella una lettera è una lettera, e uno spazio è uno spazio: fra gli arredi non si cerca più, fra i prodotti sì
    await page.keyboard.press('2')
    const search = page.getByRole('searchbox', { name: 'Cerca un prodotto' })
    await search.click()
    await page.keyboard.type('m 1 pw')
    assert.deepEqual([await search.inputValue(), await walls.getAttribute('aria-pressed'), await isPaused(page)], ['m 1 pw', 'false', true])
    await page.keyboard.press('Escape')
    await page.getByRole('dialog', { name: 'Prodotti' }).waitFor({ state: 'detached' })
    // le combinazioni restano al browser
    for (const key of ['Control+m', 'Alt+m', 'Meta+m', 'Control+1', 'Control+Space']) await page.keyboard.press(key)
    assert.deepEqual([await walls.getAttribute('aria-pressed'), await isPaused(page), await tablet(page).count()], ['false', true, 0])
    assert.equal(await picture(page), shop)
  })
})

test('SC-167: dopo un clic nessun pulsante resta scelto, e con Tab si arriva a tutti, con un bordo ben visibile', async () => {
  await inShop(async (page) => {
    const walls = button(page, 'Muri')
    await walls.click()
    assert.equal(await chosen(page), 'niente')
    // così Spazio è la pausa, e non preme «Muri» un'altra volta
    await page.keyboard.press('Space')
    await button(page, 'Metti in pausa').waitFor()
    assert.equal(await walls.getAttribute('aria-pressed'), 'true')

    const outline = (): Promise<string> => page.evaluate(() => { const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement as Element); return `${outlineStyle} ${outlineWidth}` })
    for (const name of ['Avvisi: 1 da leggere', 'Metti in pausa', 'Muri', 'Tu', 'Tutto il negozio', 'Costruisci']) {
      await tabTo(page, name)
      assert.equal(await outline(), 'solid 3px', name)
    }
    // Invio preme quello scelto; nel tablet si va avanti con Tab fra le sue cose, e quelle sotto non si raggiungono
    await page.keyboard.press('Enter')
    // con gli arredi: arrivano un attimo dopo la cornice, e a Mac carico i 60 Tab finirebbero prima
    await tablet(page).getByRole('listitem').nth(7).waitFor()
    const met = new Set<string>()
    for (let presses = 0; presses < 60; presses++) {
      await page.keyboard.press('Tab')
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))
      if (inside) met.add(await chosen(page))
      else assert.ok(!['Muri', 'Tu', 'Tutto il negozio'].includes(await chosen(page)), 'con Tab si arriva sotto il tablet')
    }
    for (const name of ['Costruisci', 'Metti in pausa', 'Chiudi', 'Tutto', 'Scaffali', 'Frigoriferi', 'Casse', 'Magazzino', 'Cassa compatta', 'Compra']) {
      assert.ok(met.has(name), `con Tab non si arriva a «${name}»: ${[...met].join(', ')}`)
    }
    // con Spazio si preme la pausa anche quando con Tab si è scelto altro
    await tabTo(page, 'Scaffali')
    await page.keyboard.press('Space')
    await tablet(page).getByRole('button', { name: 'Fai ripartire' }).waitFor()
    assert.equal(await tablet(page).getByRole('button', { name: 'Tutto', exact: true }).getAttribute('aria-current'), 'page')
  })
})

test('SC-207: il pizzico non ingrandisce la pagina, né sul negozio né sul tablet, e scorrendo di lato non si torna indietro', async () => {
  await inShop(async (page) => {
    const pinch = (x: number, y: number): Promise<boolean> => page.evaluate(([x, y]) => {
      const event = new WheelEvent('wheel', { deltaY: -40, ctrlKey: true, bubbles: true, cancelable: true, clientX: x, clientY: y })
      document.elementFromPoint(x, y)?.dispatchEvent(event)
      return event.defaultPrevented
    }, [x, y] as const)
    // sul negozio, sulle due barre, sui comandi della vista
    for (const [x, y] of [[640, 300], [300, 20], [640, 700], [60, 660]] as const) assert.ok(await pinch(x, y), `${x}, ${y}`)
    await page.keyboard.press('1')
    await tablet(page).waitFor()
    for (const [x, y] of [[640, 60], [640, 400], [150, 300], [20, 300]] as const) assert.ok(await pinch(x, y), `sul tablet: ${x}, ${y}`)
    // Safari il pizzico lo dice con un evento suo
    assert.ok(await page.evaluate(() => { const event = new Event('gesturestart', { bubbles: true, cancelable: true }); document.querySelector('[role=dialog]')?.dispatchEvent(event); return event.defaultPrevented }))
    assert.deepEqual(await page.evaluate(() => [document.documentElement, document.body].map((node) => getComputedStyle(node).overscrollBehaviorX)), ['none', 'none'])
  })
})

test('SC-185: la lingua cambia subito, anche a partita aperta, e ciò che era aperto resta aperto', async () => {
  await inShop(async (page) => {
    await page.keyboard.press('1')
    await tablet(page).getByRole('button', { name: 'Frigoriferi' }).click()
    await page.mouse.move(4, 360)
    await button(page, 'English').click()
    const english = page.getByRole('dialog', { name: 'Build' })
    await english.waitFor()
    assert.equal(await english.getByRole('button', { name: 'Fridges' }).getAttribute('aria-current'), 'page')
    await english.getByRole('button', { name: 'Double-door fridge' }).waitFor()
    assert.deepEqual((await words(top(page))).slice(0, 7), ['1', '!', 'Level 12', '4 DP', '€2,450.00', 'Wednesday 10:00', 'Paused'])
    // anche ciò che non si vede: gli XP con la virgola delle migliaia, e il giorno
    assert.deepEqual([await top(page).getByTitle(/^1,450\s\/\s2,000\sXP$/).count(), await top(page).getByTitle(/^day\s3$/).count()], [1, 1])
    await page.keyboard.press('Escape')
    await button(page, 'Whole store').waitFor()
    await button(page, 'Italiano').click()
    await button(page, 'Tutto il negozio').waitFor()
  })
})

test('SC-193: se una pagina si rompe lo si legge al suo posto, con «Riprova»; barre, tempo e negozio vanno avanti, e le altre cose si aprono', async () => {
  await inShop(async (page) => {
    const row = page.getByRole('alert').filter({ hasText: /^Questa pagina si è fermata\.\s*Riprova$/ }), said = tablet(page).getByText('Questa pagina si è fermata.'), broken = page.getByRole('region', { name: 'Questa pagina si è fermata.' }), time = page.locator('header').first().getByText(/^Mercoledì \d\d:\d\d$/)
    // la lista dei lavori è sempre in vista: se si rompe lei, lo dice nella sua riga e il resto c'è tutto
    await row.waitFor()
    await button(page, 'Riprova').click()
    await row.waitFor()
    await page.keyboard.press('Space')
    await page.keyboard.press('1')
    await said.waitFor()
    // la cornice del tablet è ancora la sua: l'ora va avanti, la pausa si preme, e si può riprovare quanto si vuole
    const before = await time.innerText()
    await page.waitForFunction((was) => ![...document.querySelectorAll('header span')].some((node) => node.textContent === was), before)
    await tablet(page).getByRole('button', { name: 'Metti in pausa' }).click()
    await tablet(page).getByRole('button', { name: 'Fai ripartire' }).waitFor()
    await button(page, 'Riprova').click()
    await said.waitFor()
    await tablet(page).getByRole('button', { name: 'Chiudi' }).click()
    await said.waitFor({ state: 'detached' })
    // una scheda rotta tiene il mirino e la ✕, e il negozio sotto risponde ancora
    await point(page, 9, 9)
    await page.getByText(/^Cassa 1( · |$)/).last().waitFor()
    await page.mouse.click(cell(9, 9).x, cell(9, 9).y)
    await broken.waitFor()
    assert.equal(await broken.getByRole('button').count(), 3)
    await page.keyboard.press('Escape')
    await broken.waitFor({ state: 'detached' })
    await point(page, 9, 7)
    await page.getByText(/^Cassa 2( · |$)/).last().waitFor()
  }, 'show=broken')
})

test('TECNICA 8: se la scheda grafica si ferma si ferma anche il tempo, e quando torna riparte solo con Spazio', async () => {
  // quando si ferma resta scritto nella console: è l'unico errore che qui ci si aspetta
  await withPage('/dev/ui/shop?world=real&rules=real&game=full-plan', async (page) => {
    await open(page)
    await page.keyboard.press('Space')
    await top(page).getByText('In pausa').waitFor({ state: 'detached' })
    const card = await page.locator('canvas').evaluateHandle((canvas) => (canvas as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context'))
    await card.evaluate((it) => it?.loseContext())
    await top(page).getByText('In pausa').waitFor()
    const before = await clock(page)
    await card.evaluate((it) => it?.restoreContext())
    await page.waitForTimeout(1_500)
    assert.deepEqual([await isPaused(page), await clock(page)], [true, before])
    await page.keyboard.press('Space')
    await top(page).getByText('In pausa').waitFor({ state: 'detached' })
    await status(page).getByText('aperta', { exact: true }).waitFor()
  }, /scheda grafica ferma/)
})

test('la schermata del negozio: chiusa e riaperta, ricomincia da capo e niente di prima resta in giro', async () => {
  await withShopPage('/dev/ui/shop', async (page) => {
    await open(page)
    await page.keyboard.press('1')
    await page.keyboard.press('Escape')
    await page.keyboard.press('m')
    await close(page)
    await open(page)
    assert.equal(await button(page, 'Muri').getAttribute('aria-pressed'), 'false')
    assert.equal(await tablet(page).count(), 0)
  })
})
