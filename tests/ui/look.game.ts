// L'aspetto dell'interfaccia (capitolo 9, AS-27…AS-30, AS-138, AS-139): il vetro scuro e gli schermi chiari, i colori con il loro segno, le icone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { hardToRead } from './looking'
import { button, inShop, point, tablet, take } from './shop-page'
import { card, inEveryState, openFridge } from './states'

const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')
const color = (thing: Locator): Promise<string> => thing.evaluate((node) => getComputedStyle(node).color)
/** Di che colore è il fondo su cui sta una cosa, e se sfoca ciò che ha dietro. */
const ground = (thing: Locator): Promise<string> => thing.evaluate((node) => {
  let at: Element | null = node
  while (at && getComputedStyle(at).backgroundColor === 'rgba(0, 0, 0, 0)') at = at.parentElement
  const { backgroundColor = '', backdropFilter = '' } = at ? getComputedStyle(at) : {}
  return backdropFilter === 'none' ? backgroundColor : `${backgroundColor} ${backdropFilter}`
})
/** #0a3434, opaco all'87% o pieno; #f0f5f1; il bianco delle schede. */
const GLASS = 'rgba(10, 52, 52, 0.87) blur(8px)', FRAME = 'rgb(10, 52, 52)', SCREEN = 'rgb(240, 245, 241)', WHITE = 'rgb(255, 255, 255)'

test('AS-27: le barre sono vetro scuro; tablet e scheda hanno la cornice scura e lo schermo chiaro, con riquadri bianchi', async () => {
  await inShop(async (page) => {
    for (const thing of [page.locator('header').first(), button(page, 'Costruisci'), button(page, 'Muri')]) assert.equal(await ground(thing), GLASS)
    await openFridge(page)
    assert.deepEqual(await Promise.all([card(page).getByRole('heading'), card(page).getByText('Pagato 1.250 €'), card(page).getByRole('listitem').first()].map(ground)), [FRAME, SCREEN, WHITE])
    await page.keyboard.press('1')
    const box = tablet(page).getByRole('listitem').first()
    await box.waitFor()
    assert.deepEqual(await Promise.all([tablet(page).getByText('Mercoledì 10:00'), tablet(page).getByText('8 articoli'), box].map(ground)), [FRAME, SCREEN, WHITE])
  })
})

test('AS-27: in nessuna schermata c’è un grande riquadro di colore pieno: il negozio resta la cosa più colorata', async () => {
  // verde, arancio, mattone, ambra, blu e giallo (AS-28), e i due della posa: un pulsante può averli, una pagina no
  const strong = ['rgb(0, 114, 94)', 'rgb(255, 148, 51)', 'rgb(170, 66, 13)', 'rgb(138, 90, 0)', 'rgb(34, 87, 135)', 'rgb(255, 215, 93)', 'rgb(47, 180, 99)', 'rgb(240, 69, 58)']
  let met = 0
  await inEveryState(async (page, state) => {
    const areas = await page.evaluate((colors) => [...document.querySelectorAll('*')].flatMap((node) => {
      const { width, height } = node.getBoundingClientRect()
      return colors.includes(getComputedStyle(node).backgroundColor) ? [{ text: node.textContent, area: width * height }] : []
    }), strong)
    met += areas.length
    // il più grande è un pulsante alto 44 e largo 300; la finestra più piccola ha 714.240 punti
    assert.deepEqual(areas.filter(({ area }) => area > 44 * 300), [], state)
  })
  assert.ok(met > 0, 'di pulsanti verdi non se ne è visto nessuno')
})

test('AS-29: «attenzione» è ambra, e ha il suo triangolo: il verde vuol dire solo che va bene', async () => {
  await inShop(async (page) => {
    await take(page, 'Frigorifero a due porte')
    const advice = page.getByText('Dopo non bastano per una cassa')
    await advice.waitFor()
    // sul vetro scuro l'ambra è quella chiara di AS-139
    assert.equal(await color(advice), 'rgb(255, 194, 77)')
    assert.equal(await advice.locator('svg.lucide-triangle-alert').isVisible(), true)
  }, 'rules=real&game=new')
})

test('AS-30: accanto a ogni colore c’è un segno: la spunta, la croce con il motivo, il meno, il punto esclamativo', async () => {
  await inShop(async (page) => {
    // manca il burro: il ripiano ha il suo «!», che si legge anche ad alta voce
    await openFridge(page)
    const missing = card(page).getByRole('img', { name: 'Finito' }).first()
    assert.deepEqual([await missing.innerText(), await ground(missing), await color(missing)], ['!', 'rgb(170, 66, 13)', WHITE])
    await page.keyboard.press('Escape')
    await take(page, 'Scaffale a parete grande')
    await point(page, 6, 8)
    await beside(page).getByText('380 €', { exact: true }).waitFor()
    assert.equal(await color(beside(page).locator('svg.lucide-check')), 'rgb(47, 180, 99)')
    await point(page, 9, 9)
    await beside(page).getByText('Qui c’è già: Cassa 1').waitFor()
    assert.equal(await color(beside(page).locator('svg.lucide-x')), 'rgb(240, 69, 58)')
  }, 'rules=real&game=full-plan')
  await withPage('/dev/ui', async (page) => {
    const below = page.getByTestId('bar-longest').getByText(/^−1\.234\.567/)
    assert.equal(await color(below), 'rgb(255, 161, 132)')
  })
})

test('AS-139: sulle barre scure i segni sono più chiari, e in ogni schermata ogni scritta si legge sul suo fondo', async () => {
  await withPage('/dev/ui', async (page) => {
    const usual = page.getByTestId('bar-usual')
    assert.deepEqual([await color(usual.getByText('36.480 €')), await color(usual.getByText('4 PS'))], ['rgb(143, 227, 181)', 'rgb(255, 215, 93)'])
    assert.deepEqual(await hardToRead(page), [])
  })
  await inEveryState(async (page, state) => { assert.deepEqual(await hardToRead(page), [], state) })
})

test('AS-138: le icone hanno tutte lo stesso tratto, un colore e gli angoli tondi; senza il nome accanto ci sono solo quelle che si riconoscono da sole', async () => {
  // la campana è sola quando non c'è niente da leggere; ingranaggio, «?» e nuvola arrivano con ciò che aprono; le due frecce delle pagine sono quelle disegnate in «Prodotti» (SC-72), e
  // la ⓘ è quella di SC-08; «−» e «+» stanno ai lati di un prezzo (SC-188), una fascia di orario si toglie con la ✕, e il nome intero resta per chi usa un lettore di schermo.
  // Un lavoro in lista è una miniatura, e il suo nome si legge passandoci sopra (SC-231). Una tinta è un colore, non un'icona: il nome di quella scelta è scritto accanto (SC-190)
  const alone = new Set(['Avvisi', 'Metti in pausa', 'Fai ripartire', 'Manuale', 'Chiudi', 'Porta la vista qui', 'Pagina prima', 'Pagina dopo', 'Togli dalla lista']), met = new Set<string>()
  await inEveryState(async (page, state) => {
    const { icons, others, bare } = await page.evaluate(() => ({
      icons: [...document.querySelectorAll('svg.lucide')].flatMap((node) => {
        const { width } = node.getBoundingClientRect(), { stroke, strokeWidth, strokeLinecap, strokeLinejoin, fill, color } = getComputedStyle(node)
        return width ? [`${(parseFloat(strokeWidth) * width / 24).toFixed(2)} ${strokeLinecap} ${strokeLinejoin} ${fill} ${stroke === color ? 'del testo' : stroke}`] : []
      }),
      // l'unico altro disegno è il simbolo del negozio, nell'angolo del tablet
      others: [...document.querySelectorAll('header svg:not(.lucide), section svg:not(.lucide), nav svg:not(.lucide), li svg:not(.lucide)')].length,
      bare: [...document.querySelectorAll('button:not([aria-label="I lavori in lista"] li button:has([style*="background-image"]), [style*="background: rgb"])')].flatMap((node) => node.getBoundingClientRect().width && !node.textContent?.trim() ? [node.getAttribute('aria-label') ?? 'senza nome'] : []),
    }))
    assert.deepEqual([...new Set(icons)], ['1.75 round round none del testo'], state)
    assert.ok(others <= 1, `${state}: ${others} disegni che non sono icone`)
    bare.forEach((name) => met.add(name))
  })
  assert.deepEqual([...met].filter((name) => !alone.has(name) && !/^(Che cosa vuol dire: |Abbassa il prezzo: |Alza il prezzo: |Togli la fascia )/.test(name)), [])
  assert.ok(met.has('Chiudi') && met.has('Porta la vista qui') && met.has('Fai ripartire'), [...met].join(', '))
})
