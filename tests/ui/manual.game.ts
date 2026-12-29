// Il manuale come si vede (capitolo 8, SC-157, SC-158, SC-175, SC-179; capitolo 1, PA-110): si apre quando lo si vuole, sulla voce giusta, e ogni
// voce sta nella pagina.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { bars, manual, manualPage, type Language } from '@/text'
import { cutWhenLonger, hardToRead, resize, tooSmall, where, whereStill } from './looking'
import { button, inShop, lines, point, tablet } from './shop-page'
import { SMALLEST, USUAL } from './states'

const book = (page: Page, language: Language = 'it'): Locator => tablet(page, bars[language].sections.buttons.manual), answer = (page: Page, language?: Language): Locator => book(page, language).getByRole('article')
const question = (page: Page): Promise<string> => answer(page).getByRole('heading').innerText()
const FIRST = manual.it[0].question, asked = (id: string): string => manual.it.find((entry) => entry.id === id)?.question ?? assert.fail(id)

test('PA-110, SC-165: il «?» in alto e il tasto H aprono il manuale, anche in pausa, e il gioco non si ferma né riparte per questo', async () => {
  await inShop(async (page) => {
    const paused = async (): Promise<boolean> => await page.getByText('In pausa').count() > 0
    assert.equal(await paused(), true)
    await button(page, 'Manuale').click()
    await answer(page).waitFor()
    assert.deepEqual([await question(page), await paused()], [FIRST, true])
    await page.keyboard.press('Escape')
    await book(page).waitFor({ state: 'detached' })
    await page.keyboard.press('Space')
    await button(page, 'Metti in pausa').waitFor()
    await page.keyboard.press('h')
    await answer(page).waitFor()
    assert.equal(await paused(), false)
    // con un arredo in mano H non fa niente: la sagoma resta lì
    await page.keyboard.press('Escape')
    await button(page, 'Costruisci').click()
    await tablet(page).getByRole('button', { name: 'Compra' }).first().click()
    await tablet(page).waitFor({ state: 'detached' })
    await page.keyboard.press('h')
    await page.waitForTimeout(200)
    assert.equal(await book(page).count(), 0)
  })
})

test('SC-157, SC-04: si apre sulla voce della schermata che si aveva davanti, e «‹» ci torna; dal negozio si riapre dov’era', async () => {
  await inShop(async (page) => {
    await page.keyboard.press('h')
    await book(page).getByRole('button', { name: 'Clienti', exact: true }).click()
    assert.equal(await question(page), asked('serve'))
    await page.keyboard.press('Escape')
    await page.keyboard.press('h')
    assert.equal(await question(page), asked('serve'))
    await page.keyboard.press('Escape')
    // uno scaffale del retro: la voce la dice la sua scheda
    const { x, y } = await point(page, 16, 2)
    await page.mouse.click(x, y)
    await page.locator('section[aria-labelledby]').waitFor()
    await page.keyboard.press('h')
    await answer(page).waitFor()
    assert.equal(await question(page), asked('stockroom'))
    await page.keyboard.press('Escape')
    // da una sezione del tablet: «‹» riporta lì
    await button(page, 'Costruisci').click()
    await tablet(page).getByRole('button', { name: 'Magazzino', exact: true }).click()
    await page.keyboard.press('h')
    await answer(page).waitFor()
    assert.equal(await question(page), asked('stockroom'))
    await book(page).getByRole('button', { name: 'Indietro: Costruisci' }).click()
    await tablet(page).waitFor()
    assert.equal(await tablet(page).getByRole('button', { name: 'Magazzino', exact: true }).getAttribute('aria-current'), 'true')
  }, 'rules=real&game=full-plan')
})

test('SC-158: «Portami lì» apre la scheda della cassa e la pagina dell’ordine, e «‹» riporta alla voce', async () => {
  await inShop(async (page) => {
    await page.keyboard.press('h')
    await book(page).getByRole('button', { name: 'Clienti', exact: true }).click()
    const go = answer(page).getByRole('button', { name: /^Portami lì/ })
    await go.first().click()
    await page.getByRole('region', { name: 'Cassa 1' }).waitFor()
    await page.getByRole('region', { name: 'Cassa 1' }).getByRole('button', { name: 'Indietro: Manuale' }).click()
    await answer(page).waitFor()
    assert.equal(await question(page), asked('serve'))
    await book(page).getByRole('button', { name: asked('bags'), exact: true }).click()
    await go.nth(1).click()
    await tablet(page, 'Prodotti').getByRole('button', { name: 'Materiali', exact: true }).and(page.locator('[aria-current=true]')).waitFor()
  }, 'rules=real&game=first-line')
})

test('SC-157, SC-158, SC-175: da una domanda all’altra si leggono tutte, e nessuna voce è più alta della pagina, nelle due lingue, dalla finestra più piccola alla più grande, anche accanto a ciò che si è trovato', async () => {
  for (const language of ['it', 'en'] as const) await inShop(async (page) => {
    if (language === 'en') {
      await page.mouse.move(4, USUAL.height / 2)
      await button(page, 'English').click()
      await page.mouse.move(600, 300)
    }
    await page.keyboard.press('h')
    const { search } = manualPage[language].words, field = book(page, language).getByRole('searchbox', { name: search })
    for (const size of [SMALLEST, USUAL, { width: 1920, height: 1080 }]) {
      await resize(page, size)
      await whereStill(book(page, language))
      const bottom = (await where(book(page, language))).y + (await where(book(page, language))).height
      const fits = async (id: string, how: string): Promise<void> => {
        const { y, height } = await where(answer(page, language))
        // sotto resta il margine della pagina
        assert.ok(y + height <= bottom - 8, `${language} ${size.width}, ${id}${how}: finisce a ${Math.round(y + height)}, la pagina a ${Math.round(bottom)}`)
        assert.deepEqual(await answer(page, language).evaluate((node) => [node.scrollWidth - node.clientWidth, node.scrollHeight - node.clientHeight]), [0, 0], id)
        // e ciò che c'è scritto in una tessera non esce dalla sua tessera
        const out = await answer(page, language).locator('li > *').evaluateAll((tiles) => tiles.flatMap((tile) => {
          const { right, bottom } = tile.getBoundingClientRect()
          return [...tile.querySelectorAll('p, button')].filter((one) => one.getBoundingClientRect().bottom > bottom + 0.5 || one.getBoundingClientRect().right > right + 0.5).map((one) => one.textContent)
        }))
        assert.deepEqual(out, [], `${language} ${size.width}, ${id}${how}`)
      }
      for (const [at, { id, section, question }] of manual[language].entries()) {
        await field.fill('')
        // la prima di un argomento si apre da lui; dopo, la domanda che viene è sempre la prima in fondo
        if (manual[language][at - 1]?.section === section) await book(page, language).getByRole('navigation', { name: manualPage[language].words.questions }).getByRole('button').first().click()
        else await book(page, language).getByRole('navigation', { name: manualPage[language].words.sections }).getByRole('button', { name: section, exact: true }).click()
        await answer(page, language).getByRole('heading', { name: question, exact: true }).waitFor()
        await fits(id, '')
        // cercandola, accanto c'è la colonna di ciò che si è trovato, e la voce è più stretta
        await field.fill(question)
        await book(page, language).getByRole('navigation', { name: manualPage[language].words.questions }).waitFor()
        await answer(page, language).getByRole('heading', { name: question, exact: true }).waitFor()
        await fits(id, ', cercandola')
      }
    }
  })
})

test('SC-171, SC-183: nel manuale niente è troppo piccolo, si legge male o si taglia, nella finestra più piccola', async () => {
  await inShop(async (page) => {
    await page.keyboard.press('h')
    await resize(page, SMALLEST)
    await whereStill(book(page))
    for (const section of ['Primi passi', 'Clienti']) {
      await book(page).getByRole('button', { name: section, exact: true }).click()
      assert.deepEqual([await tooSmall(page), await hardToRead(page), await cutWhenLonger(page, 'button, h2', '[role=dialog]')], [[], [], []], section)
    }
  })
})

test('SC-179: il manuale non si apre mai da solo, e in una partita nuova niente invita ad aprirlo', async () => {
  await inShop(async (page) => {
    await page.keyboard.press('Space')
    await page.waitForTimeout(1_500)
    assert.equal(await page.getByRole('dialog').count(), 0)
    const said = (await lines(page.locator('.fixed.inset-0').first())).join(' ')
    assert.doesNotMatch(said, /manuale|guida|aiuto|primi passi|comincia da/i)
  }, 'show=empty')
})
