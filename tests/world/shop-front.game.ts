// L'insegna e la sua targhetta come si vedono dalla telecamera (docs/progetto/9-aspetto.md, AS-42, AS-44 e AS-49; docs/tecnica/negozio-3d.md, 5.1). Il negozio è quello
// finto di `/dev/style`: si chiama «Bottega di prova», e la sua porta va da 58 a 60 metri, sul muro a sud.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { photo, stillShop } from './pictures'

/** La finestra di `withPage`, e da dove si guarda. */
const SIZE = { width: 1280, height: 720 }, VIEW = { x: 57, z: 75, distance: 14, turn: 0 }
/** La faccia del pannello, poco più in fuori del muro. */
const FACE = 77.26

/** I colori che si cercano: le lettere scure, e il fondo della targhetta verde da aperto e ambra in chiusura. */
type Color = 'dark' | 'green' | 'amber'
/** Quanta parte di un pezzo della facciata è di quel colore: da x a x e da y a y, in metri. */
function written(page: Page, picture: Buffer, [fromX, toX]: readonly [number, number], [fromY, toY]: readonly [number, number], color: Color = 'dark'): Promise<number> {
  const camera = new Camera()
  camera.resize(SIZE.width, SIZE.height)
  camera.place(VIEW)
  const corners = [[fromX, fromY], [toX, fromY], [fromX, toY], [toX, toY]].map(([x, y]) => camera.toScreen(x, y, FACE))
  const left = Math.max(corners[0].x, corners[2].x), top = Math.max(corners[2].y, corners[3].y), right = Math.min(corners[1].x, corners[3].x), bottom = Math.min(corners[0].y, corners[1].y)
  return page.evaluate(async ({ image, area, color }) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(image), (letter) => letter.charCodeAt(0))])), pen = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
    pen?.drawImage(bitmap, 0, 0)
    const data = pen?.getImageData(area.left, area.top, area.width, area.height).data ?? new Uint8ClampedArray()
    let found = 0
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
      if (color === 'dark' ? r < 40 && g < 80 && b < 80 : color === 'green' ? g > 200 && r < g - 40 && b < g - 25 : r > 200 && b < r - 90 && g > r - 90) found++
    }
    return found / (data.length / 4)
  }, { image: picture.toString('base64'), area: { left: Math.round(left), top: Math.round(top), width: Math.round(right - left), height: Math.round(bottom - top) }, color })
}
const address = (walls: 'high' | 'low'): string => `/dev/style?quality=medium&walls=${walls}&${Object.entries(VIEW).map(([name, value]) => `${name}=${value}`).join('&')}`

test('AS-42, AS-44: l’insegna c’è dal primo minuto, sopra la porta, e il nome si vede', () =>
  withPage(address('high'), async (page) => {
    const now = await stillShop(page), above = await written(page, now, [58.6, 60.1], [2.55, 2.95])
    assert.ok(above > 0.2, `sopra la porta è scura la parte ${above}`)
  }))

test('PA-26, SC-64: cambiato il nome del negozio, l’insegna sulla facciata si riscrive da sola', () => {
  /** Dove cominciava «Bottega di prova», e dove finisce il pannello di «Bi», largo due metri sopra la porta. */
  const before = [[56.9, 57.8], [2.55, 2.95]] as const, after = [[59, 59.7], [2.55, 2.95]] as const
  return withPage(address('high'), async (page) => {
    const long = await stillShop(page), there = await written(page, long, ...before)
    assert.ok(there > 0.1, `il nome lungo è scuro per la parte ${there}`)
    await page.goto(`${address('high')}&do=${encodeURIComponent('[[0,{"do":"shop.name","name":"Bi"}]]')}`)
    const short = await stillShop(page), gone = await written(page, short, ...before), now = await written(page, short, ...after)
    assert.ok(gone < 0.02, `del nome di prima resta la parte ${gone}`)
    assert.ok(now > 0.1, `«Bi» è scuro per la parte ${now}`)
  })
})

test('AS-54: con i muri abbassati l’insegna sta accanto alla porta, e davanti alla porta non c’è niente', () =>
  withPage(address('low'), async (page) => {
    // fra lei e la porta c'è la targhetta: il nome finisce a 56 metri
    const now = await stillShop(page), beside = await written(page, now, [54.4, 55.8], [0.2, 0.6]), door = await written(page, now, [58.1, 59.9], [0.2, 0.8])
    assert.ok(beside > 0.2, `accanto alla porta è scura la parte ${beside}`)
    assert.ok(door < 0.03, `nella porta è scura la parte ${door}`)
  }))

/** Il fondo della targhetta: con i muri alti sopra la porta, abbassati fra la porta e l'insegna. */
const ABOVE = [[58.4, 59.6], [2.13, 2.31]] as const, BESIDE = [[56.4, 57.5], [0.36, 0.53]] as const

test('AS-49: con i muri alti si legge «Aperto» sopra la porta, scuro su un fondo verde', () =>
  withPage(address('high'), async (page) => {
    const now = await stillShop(page), back = await written(page, now, ...ABOVE, 'green'), word = await written(page, now, ...ABOVE)
    assert.ok(back > 0.5 && word > 0.08, `verde ${back}, scuro ${word}`)
    // cambiando lingua diventa «Open», più corta: dove finiva «Aperto» resta il fondo
    const end = (picture: Buffer): Promise<number> => written(page, picture, [59.34, 59.41], ABOVE[1])
    assert.ok((await end(now)) > 0.1, 'la «o» di «Aperto»')
    await page.keyboard.press('KeyL')
    await photo(page, 'in inglese', async (after) => (await end(after)) < 0.02)
  }))

test('AS-49: chiudendo con dei clienti dentro, la targhetta passa subito da «Aperto» a «In chiusura»', () =>
  // la partita pronta con tre clienti in fila; dopo otto secondi si preme «Chiudi ora»
  withPage(`${address('low')}&game=first-line&do=${encodeURIComponent('[[8,{"do":"shop.close"}]]')}`, async (page) => {
    await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached' })
    const seen = (now: Buffer, color: Color): Promise<number> => written(page, now, ...BESIDE, color)
    await photo(page, 'aperto: verde', async (now) => (await seen(now, 'green')) > 0.4 && (await seen(now, 'amber')) < 0.05)
    await photo(page, 'in chiusura: ambra', async (now) => (await seen(now, 'amber')) > 0.25 && (await seen(now, 'green')) < 0.05)
  }))
