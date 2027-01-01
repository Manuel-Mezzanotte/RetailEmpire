// Le miniature come vengono (docs/tecnica/negozio-3d.md, 4.6). La pagina di prova le chiede allo studio come fa il tablet.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Color } from 'three'
import { TINTS } from '@/shared/tints'
import { withPage } from '../setup/browser'

/** I venti prodotti della fase 1 e le buste delle casse. */
const GOODS = [
  'butter', 'couscous', 'cream', 'eggs', 'flour', 'fresh-milk', 'fresh-pasta', 'lactose-free-milk', 'mozzarella', 'olive-oil', 'penne', 'polenta', 'pudding', 'rice', 'ricotta', 'salt', 'spaghetti', 'sugar',
  'vinegar', 'yogurt', 'paper-bags',
]
/** I cinque pezzi con cui si rifà la facciata. */
const WALLS = ['wall', 'wall-with-window', 'wall-with-large-window', 'window', 'door']
/** Gli otto arredi della fase 1. */
const SOLD = ['wall-shelf-small', 'wall-shelf-large', 'gondola-small', 'fridge-single-door', 'fridge-double-door', 'checkout-compact', 'storage-rack-small', 'cold-storage-rack']

/**
 * Un'immagine letta punto per punto: quanto è grande, quanto è pieno il suo bordo, quanta parte è disegnata, e di questa quanta ha ogni tinta (0–359);
 * quanto del riquadro occupa il disegno per il lungo, e in larghezza; e il colore medio di ogni quadratino di 16 punti, per confrontarne due.
 */
interface Look { readonly size: number; readonly border: number; readonly drawn: number; readonly hues: readonly number[]; readonly fills: number; readonly wide: number; readonly squares: readonly number[] }

function look(page: Page, which: string): Promise<Look> {
  // qui dentro niente funzioni con un nome: nella pagina il loro nome non arriva
  return page.evaluate(async (selector) => {
    const image = new Image(), place = document.querySelector(selector), hues = Array<number>(360).fill(0), squares = Array<number>(32 * 32 * 3).fill(0)
    image.src = /url\("(.+)"\)/.exec(place ? getComputedStyle(place).backgroundImage : '')?.[1] ?? ''
    await image.decode()
    const { width, height } = image, pen = new OffscreenCanvas(width, height).getContext('2d')
    pen?.drawImage(image, 0, 0)
    const data = pen?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray()
    let border = 0, drawn = 0, left = width, right = 0, top = height, bottom = 0
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % width, y = Math.floor(i / 4 / width), [r, g, b, full] = data.subarray(i, i + 4)
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) border = Math.max(border, full)
      const square = (Math.floor((y / height) * 32) * 32 + Math.floor((x / width) * 32)) * 3
      squares[square] += r * full / 65_280; squares[square + 1] += g * full / 65_280; squares[square + 2] += b * full / 65_280
      if (full < 250) continue
      drawn++
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      const most = Math.max(r, g, b), wide = most - Math.min(r, g, b)
      // i grigi una tinta non ce l'hanno
      if (wide > 60) hues[Math.floor(60 * (most === r ? (g - b) / wide + 6 : most === g ? 2 + (b - r) / wide : 4 + (r - g) / wide)) % 360]++
    }
    return { size: width, border, drawn: drawn / (width * height), hues: hues.map((many) => many / drawn), fills: Math.max(right - left + 1, bottom - top + 1) / width, wide: (right - left + 1) / width, squares }
  }, which)
}
/** Quanta parte del disegno ha la tinta di un colore, più chiara o più scura che sia. */
function painted({ hues }: Look, color: string): number {
  const { h } = new Color(color).getHSL({ h: 0, s: 0, l: 0 }), aim = Math.round(h * 360)
  return hues.reduce((sum, many, hue) => (Math.min(Math.abs(hue - aim), 360 - Math.abs(hue - aim)) < 12 ? sum + many : sum), 0)
}
/** In quanti quadratini su cento due immagini sono diverse. */
function apart(one: Look, other: Look): number {
  // ogni quadratino ha 256 punti
  const changed = new Set(one.squares.flatMap((sum, i) => (Math.abs(sum - other.squares[i]) > 256 / 255 * 6 ? [Math.floor(i / 3)] : [])))
  return (changed.size / 1024) * 100
}
/** Aspetta che il riquadro abbia un'immagine diversa da `before`, e dà il suo indirizzo. */
async function address(page: Page, which: string, before = ''): Promise<string> {
  const now = await page.waitForFunction(([selector, old]) => {
    const place = document.querySelector(selector), shown = place ? getComputedStyle(place).backgroundImage : 'none'
    return shown !== 'none' && shown !== old && shown
  }, [which, before], { timeout: 60_000 })
  return String(await now.jsonValue())
}

test('AS-41: in «Costruisci» ogni arredo ha la sua immagine, tutta intera su fondo trasparente, nei colori aziendali', () =>
  withPage('/dev/style/pictures?main=24&second=25', async (page) => {
    const shelf = '[data-model="wall-shelf-small"]', green = TINTS[24].color, other = TINTS[27].color
    for (const id of SOLD) {
      const which = `[data-model="${id}"]`
      await address(page, which)
      const { size, border, drawn } = await look(page, which)
      assert.equal(size, 512, id)
      // ci può arrivare solo la fine dell'ombra per terra, che non si vede più
      assert.ok(border < 3, `${id} tocca il bordo del riquadro: ${border}`)
      assert.ok(drawn > 0.08 && drawn < 0.7, `${id}: è disegnata la parte ${drawn}`)
    }
    const before = await address(page, shelf), first = await look(page, shelf)
    assert.ok(painted(first, green) > 0.02 && painted(first, other) < 0.002, `${painted(first, green)} ${painted(first, other)}`)
    // la pagina di un arredo ne chiede una più grande, dello stesso
    await address(page, '[data-large="wall-shelf-small"]')
    assert.equal((await look(page, '[data-large="wall-shelf-small"]')).size, 768)
    await page.getByLabel('Principale').selectOption('27')
    await address(page, shelf, before)
    const then = await look(page, shelf)
    assert.ok(painted(then, green) < 0.002 && painted(then, other) > 0.02, `${painted(then, green)} ${painted(then, other)}`)
  }))

test('AS-41, AS-17: i pezzi di muro si vedono dalla sala, tutti alla stessa distanza: uno da due caselle è largo il doppio', () =>
  withPage('/dev/style/pictures?main=24&second=25', async (page) => {
    const seen = new Map<string, Look>(), green = TINTS[24].color, other = TINTS[27].color
    for (const piece of WALLS) {
      const which = `[data-model="structure-${piece}"]`
      await address(page, which)
      const its = await look(page, which)
      seen.set(piece, its)
      assert.ok(its.border < 3, `${piece} tocca il bordo del riquadro: ${its.border}`)
      // la fascia ha il colore principale
      assert.ok(painted(its, green) > 0.01 && painted(its, other) < 0.002, `${piece}: ${painted(its, green)} ${painted(its, other)}`)
    }
    const wide = (piece: string): number => seen.get(piece)?.wide ?? assert.fail(piece)
    for (const piece of ['wall-with-large-window', 'door']) assert.ok(wide(piece) / wide('wall') > 1.6 && wide(piece) / wide('wall') < 2.1, `${piece}: ${wide(piece) / wide('wall')}`)
    // sono cinque immagini diverse
    for (const [i, one] of WALLS.entries()) for (const two of WALLS.slice(i + 1)) assert.ok(apart(seen.get(one) ?? assert.fail(), seen.get(two) ?? assert.fail()) > 3, `${one} e ${two}`)
  }))

test('AS-41, AS-32: in «Ordina» ogni prodotto riempie il suo riquadro, con il nome nella lingua di chi gioca; le buste hanno il colore del negozio', () =>
  withPage('/dev/style/pictures?main=24&second=25', async (page) => {
    const flour = '[data-model="flour"]', bags = '[data-model="paper-bags"]', green = TINTS[24].color, other = TINTS[27].color
    for (const id of GOODS) {
      const which = `[data-model="${id}"]`
      await address(page, which)
      const { size, border, fills } = await look(page, which)
      assert.equal(size, 512, id)
      assert.ok(border < 3, `${id} tocca il bordo del riquadro: ${border}`)
      assert.ok(fills > (id === 'paper-bags' ? 0.8 : 0.85) && fills < 0.95, `${id} riempie ${fills} del riquadro`)
    }
    const [italian, bundle] = [await look(page, flour), await look(page, bags)], addresses = [await address(page, flour), await address(page, bags)]
    assert.ok(painted(bundle, green) > 0.05 && painted(bundle, other) < 0.002, `${painted(bundle, green)} ${painted(bundle, other)}`)
    await page.getByRole('button', { name: 'Italiano' }).click()
    addresses[0] = await address(page, flour, addresses[0])
    const english = await look(page, flour), changed = apart(italian, english)
    // cambia il nome, FARINA o FLOUR, e nient'altro
    assert.ok(changed > 0.5 && changed < 6, `fra una lingua e l’altra cambia il ${changed}% dell’immagine`)
    addresses[1] = await address(page, bags, addresses[1])
    await page.getByLabel('Principale').selectOption('27')
    await address(page, flour, addresses[0])
    await address(page, bags, addresses[1])
    assert.equal(apart(english, await look(page, flour)), 0, 'la farina non ha i colori del negozio')
    const then = await look(page, bags)
    assert.ok(painted(then, green) < 0.002 && painted(then, other) > 0.05, `${painted(then, green)} ${painted(then, other)}`)
  }))

/** Com'è l'elenco lungo, dopo averlo fatto scorrere di `screens` schermate tutte in una volta e prima che il browser abbia il tempo di fare altro. */
function scrolled(page: Page, screens: number): Promise<{ all: number; seen: number; empty: number; upTo: number; asked: number }> {
  return page.evaluate((by) => {
    const list = document.querySelector('.scrolls'), boxes = [...document.querySelectorAll('[data-picture]')]
    if (!list || !window.pictures) throw new Error('l’elenco non è aperto')
    list.scrollTop += by * list.clientHeight
    const view = list.getBoundingClientRect(), seen = boxes.filter((box) => { const { top, bottom } = box.getBoundingClientRect(); return bottom > view.top && top < view.bottom })
    return {
      all: boxes.length, seen: seen.length, empty: seen.filter((box) => box.querySelector('[data-waiting]')).length,
      // fin dove arriva la schermata dopo
      upTo: boxes.filter((box) => box.getBoundingClientRect().top <= view.bottom + view.height).length, asked: new Set(window.pictures.asked).size,
    }
  }, screens)
}
/** Aspetta che abbiano la loro immagine i riquadri che si vedono e quelli della schermata dopo. */
const settled = (page: Page): Promise<unknown> => page.waitForFunction(() => {
  const view = document.querySelector('.scrolls')?.getBoundingClientRect()
  return view && [...document.querySelectorAll('[data-picture]')].every((box) => {
    const { top, bottom } = box.getBoundingClientRect()
    return bottom < view.top || top > view.bottom + view.height || !box.querySelector('[data-waiting]')
  })
}, null, { timeout: 60_000 })

test('negozio-3d, 4.6: un elenco lungo chiede le miniature una schermata prima: scorrendo sono già tutte al loro posto, e quelle lontane non si chiedono', () =>
  withPage('/dev/style/pictures?list', async (page) => {
    await settled(page)
    for (let screen = 0; screen < 4; screen++) {
      const { all, seen, empty, upTo, asked } = await scrolled(page, screen ? 0.95 : 0)
      assert.ok(seen >= 12 && all > 400, `si vedono ${seen} riquadri su ${all}`)
      assert.equal(empty, 0, `dopo ${screen} schermate ci sono ${empty} riquadri vuoti`)
      assert.ok(asked <= upTo, `chieste ${asked} miniature, e fino alla schermata dopo i riquadri sono ${upTo}`)
      await settled(page)
    }
  }))

test('negozio-3d, 4.6: saltando in fondo a un elenco lungo non si disegna ciò che sta in mezzo; chiuso l’elenco, chi aspettava lascia il posto', () =>
  withPage('/dev/style/pictures?list', async (page) => {
    await settled(page)
    const { upTo } = await scrolled(page, 0), ready = (): Promise<number> => page.evaluate(() => window.pictures?.ready.length ?? 0)
    const { all, seen } = await scrolled(page, 1_000)
    await settled(page)
    const drawn = await ready()
    // la prima schermata con quella dopo, e l'ultima con quella prima
    assert.ok(drawn <= upTo + seen * 3 && drawn < all / 2, `disegnate ${drawn} su ${all}`)
    await scrolled(page, -8)
    await page.waitForFunction((before) => (window.pictures?.ready.length ?? 0) > before, drawn)
    await page.getByRole('button', { name: 'Chiudi' }).click()
    const then = await ready()
    await page.waitForTimeout(400)
    // se ne finiscono al massimo le due già cominciate
    assert.ok(await ready() <= then + 2, `chiuso l’elenco se ne sono disegnate altre ${await ready() - then}`)
  }))
