// L'aspetto dell'interfaccia (capitolo 9, AS-27…AS-30, AS-138, AS-139): le tessere bianche sui vassoi azzurri, i colori con il loro segno, le icone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright-core'
import { withPage } from '../setup/browser'
import { hardToRead } from './looking'
import { button, inShop, point, tablet, take } from './shop-page'
import { card, inEveryState, openFridge } from './states'

const beside = (page: Page): Locator => page.locator('.pointer-events-none.absolute.w-max')
const color = (thing: Locator): Promise<string> => thing.evaluate((node) => getComputedStyle(node).color)
/** Di che colore è il fondo su cui sta una cosa: una tinta, o le due di una sfumatura. */
const ground = (thing: Locator): Promise<string> => thing.evaluate((node) => {
  for (let at: Element | null = node; at; at = at.parentElement) {
    const { backgroundColor, backgroundImage } = getComputedStyle(at), shades = backgroundImage.match(/rgba?\([^)]*\)/g)
    if (shades) return shades.join(' → ')
    if (backgroundColor !== 'rgba(0, 0, 0, 0)') return backgroundColor
  }
  return 'niente: si vede il negozio'
})
/** #e8f2f9 → #d6e4ee, il vassoio; il bianco delle tessere; #ffdc74 → #ffc233, ciò che è scelto. */
const TRAY = 'rgb(232, 242, 249) → rgb(214, 228, 238)', WHITE = 'rgb(255, 255, 255)', CHOSEN = 'rgb(255, 220, 116) → rgb(255, 194, 51)'
const AWNING = 'svg [id^="awning"]'

test('AS-27: tablet e finestrelle sono vassoi azzurri con tessere bianche; sopra il negozio le barre sono solo tessere, senza una striscia dietro; la tenda c’è solo sul tablet', async () => {
  await inShop(async (page) => {
    for (const thing of [page.locator('header').first().getByText('Mercoledì 10:00'), button(page, 'Costruisci'), button(page, 'Muri')]) assert.equal(await ground(thing), WHITE)
    // fra una tessera e l'altra si vede il negozio: di loro non c'è niente, né un fondo né un vetro
    const strips = [page.locator('header').first(), button(page, 'Costruisci').locator('..'), button(page, 'Muri').locator('..')]
    for (const strip of strips) assert.deepEqual(await strip.evaluate((node) => { const { backgroundColor, backgroundImage, backdropFilter } = getComputedStyle(node); return [backgroundColor, backgroundImage, backdropFilter] }), ['rgba(0, 0, 0, 0)', 'none', 'none'])
    await openFridge(page)
    assert.deepEqual(await Promise.all([card(page).getByRole('heading').first(), card(page).getByRole('listitem').first().getByRole('button')].map(ground)), [TRAY, WHITE])
    assert.equal(await page.locator(AWNING).count(), 0)
    await page.keyboard.press('1')
    const box = tablet(page).getByRole('listitem').first()
    await box.waitFor()
    assert.deepEqual(await Promise.all([tablet(page).getByText('Mercoledì 10:00'), box, button(page, 'Tutto')].map(ground)), [TRAY, WHITE, CHOSEN])
    assert.ok(await page.locator(AWNING).count() > 0, 'sul tablet la tenda non c’è')
  })
})

test('AS-27: in nessuna schermata c’è un grande riquadro di colore pieno, e il pulsante blu è al massimo uno', async () => {
  // blu, giallo, verde, rosso, viola, le ore, il cartone, i segni degli avvisi, e i due della posa (AS-28): un pulsante può averli, una pagina no
  const strong = ['61, 150, 245', '28, 116, 220', '255, 220, 116', '255, 194, 51', '12, 135, 82', '207, 47, 59', '101, 71, 201', '255, 211, 78', '10, 115, 70', '234, 179, 95', '226, 118, 27', '85, 104, 138', '47, 180, 99', '240, 69, 58']
  let met = 0, blue = 0
  await inEveryState(async (page, state) => {
    const areas = await page.evaluate((colors) => [...document.querySelectorAll('*')].flatMap((node) => {
      const { width, height } = node.getBoundingClientRect(), { backgroundColor, backgroundImage } = getComputedStyle(node)
      return width && colors.some((one) => `${backgroundColor} ${backgroundImage}`.includes(`(${one})`)) ? [{ text: node.textContent, short: Math.min(width, height) }] : []
    }), strong)
    met += areas.length
    // il più grosso è una sezione del tablet, larga e alta meno di 90: più di così è un riquadro, non un pulsante
    assert.deepEqual(areas.filter(({ short }) => short > 90), [], state)
    const mains = await page.locator('.press.main:visible').allInnerTexts()
    blue += mains.length
    assert.ok(mains.length <= 1, `${state}: due pulsanti blu, ${mains.join(' e ')}`)
  })
  assert.ok(met > 0 && blue > 0, 'di colori forti non se ne è visto nessuno')
})

test('AS-29: «attenzione» è arancio, e ha il suo triangolo: il verde vuol dire solo che va bene', async () => {
  await inShop(async (page) => {
    await take(page, 'Frigorifero a due porte')
    const advice = page.getByText('Dopo non bastano per una cassa')
    await advice.waitFor()
    // #a4550c, l'arancio che si legge sul bianco
    assert.deepEqual([await color(advice), await ground(advice)], ['rgb(164, 85, 12)', WHITE])
    assert.equal(await advice.locator('svg.lucide-triangle-alert').isVisible(), true)
  }, 'rules=real&game=new')
})

test('AS-30, SC-56: accanto a ogni colore c’è un segno: lo zero, la spunta, la croce con il motivo, il meno, il punto esclamativo', async () => {
  await inShop(async (page) => {
    // manca il burro: il suo ripiano dice zero, e il rosso viene dopo
    await openFridge(page)
    const missing = card(page).getByRole('listitem').getByText('0', { exact: true }).first()
    assert.equal(await color(missing), 'rgb(207, 47, 59)')
    await page.keyboard.press('Escape')
    await take(page, 'Scaffale a parete grande')
    await point(page, 6, 8)
    await beside(page).getByText('380 €', { exact: true }).waitFor()
    assert.deepEqual([await beside(page).locator('svg.lucide-check').isVisible(), await ground(beside(page).locator('svg.lucide-check'))], [true, 'rgb(47, 180, 99)'])
    await point(page, 9, 9)
    await beside(page).getByText('Qui c’è già: Cassa 1').waitFor()
    assert.deepEqual([await beside(page).locator('svg.lucide-x').isVisible(), await ground(beside(page).locator('svg.lucide-x'))], [true, 'rgb(240, 69, 58)'])
  }, 'rules=real&game=full-plan')
  await withPage('/dev/ui', async (page) => {
    const below = page.getByTestId('bar-longest').getByText(/^−1\.234\.567/)
    assert.equal(await color(below), 'rgb(207, 47, 59)')
    const bell = page.getByTestId('bar-longest').getByText('!!', { exact: true })
    assert.deepEqual([await color(bell), await ground(bell)], [WHITE, 'rgb(207, 47, 59)'])
  })
})

test('AS-139, AS-21: sopra il negozio il saldo è verde su una tessera bianca e i punti hanno la loro etichetta gialla; in ogni schermata ogni scritta si legge sul suo fondo', async () => {
  await withPage('/dev/ui', async (page) => {
    const usual = page.getByTestId('bar-usual'), balance = usual.getByText('36.480,00 €'), points = usual.getByText('4 PS')
    assert.deepEqual([await color(balance), await ground(balance)], ['rgb(12, 135, 82)', WHITE])
    assert.deepEqual([await color(points), await ground(points)], ['rgb(61, 42, 0)', 'rgb(255, 211, 78)'])
    assert.deepEqual(await hardToRead(page), [])
  })
  await inEveryState(async (page, state) => { assert.deepEqual(await hardToRead(page), [], state) })
})

test('AS-138: le icone hanno un tratto solo, un colore e gli angoli tondi; senza il nome accanto ci sono solo quelle che si riconoscono da sole', async () => {
  // la campana è sola quando non c'è niente da leggere; ingranaggio, «?» e nuvola arrivano con ciò che aprono; la ⓘ è quella di SC-08, «‹» torna indietro.
  // Un lavoro in lista è una miniatura, e il suo nome si legge passandoci sopra (SC-231).
  // «−» e «+» stanno ai due lati di ciò che cambiano: un prezzo, i colli, il minimo e il massimo.
  // Nelle Finanze e nei Prezzi le frecce stanno da sole, come nelle tavole. Una tinta è un colore, non un'icona: il nome di quella scelta è scritto accanto (SC-190)
  const alone = new Set(['Avvisi', 'Metti in pausa', 'Fai ripartire', 'Manuale', 'Chiudi', 'Porta la vista qui', 'Togli dalla lista', 'Chiudi l’elenco']), met = new Set<string>()
  await inEveryState(async (page, state) => {
    const { icons, bare } = await page.evaluate(() => ({
      icons: [...document.querySelectorAll('svg.lucide')].flatMap((node) => {
        const { width } = node.getBoundingClientRect(), { stroke, strokeWidth, strokeLinecap, strokeLinejoin, fill, color } = getComputedStyle(node), thick = parseFloat(strokeWidth)
        if (!width) return []
        // di solito 2,5 su 24; un segno che sta da solo («+», «−», «=», «✓», «✕», una freccia) è più grosso, un'icona grande appena più sottile, e quella nell'angolo di un lavoro in lista è così piccola che a 2,5 si perde
        const isSign = /lucide-(plus|minus|equal|check|x|chevron|arrow|trash)/.test(node.getAttribute('class') ?? ''), right = width > 28 ? [2.2, 2.4, 3] : width < 15 ? [2.5, 3] : isSign ? [2.4, 2.5, 3] : [2.5]
        return [`${right.includes(thick) ? 'giusto' : `${node.getAttribute('class')} ${thick} a ${width}`} ${strokeLinecap} ${strokeLinejoin} ${fill} ${stroke === color ? 'del testo' : stroke}`]
      }),
      bare: [...document.querySelectorAll('button:not([aria-label="I lavori in lista"] li button, .swatch, [aria-hidden] button)')].flatMap((node) => node.getBoundingClientRect().width && !node.textContent?.trim() ? [node.getAttribute('aria-label') ?? node.getAttribute('title') ?? 'senza nome'] : []),
    }))
    assert.deepEqual([...new Set(icons)], ['giusto round round none del testo'], state)
    bare.forEach((name) => met.add(name))
  })
  assert.deepEqual([...met].filter((name) => !alone.has(name) && !/^(Che cosa vuol dire: |Indietro: |Abbassa il prezzo: |Alza il prezzo: |Un collo in (più|meno): |(Abbassa|Alza) il (minimo|massimo)$|(Apre|Chiude) alle |Togli l’orario |Togli la chiusura |Il giorno (prima|dopo)$|L’ultima volta che mancava: |Torna al consigliato: )/.test(name)), [])
  assert.ok(met.has('Chiudi') && met.has('Porta la vista qui') && met.has('Fai ripartire'), [...met].join(', '))
})
