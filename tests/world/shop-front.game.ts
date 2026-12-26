// L'insegna come si vede dalla telecamera (docs/progetto/9-aspetto.md, AS-42 e AS-44; docs/tecnica/negozio-3d.md, 5.1). Il negozio è quello
// finto di `/dev/style`: si chiama «Bottega di prova», e la sua porta va da 58 a 60 metri, sul muro a sud.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { stillShop } from './pictures'

/** La finestra di `withPage`, e da dove si guarda. */
const SIZE = { width: 1280, height: 720 }, VIEW = { x: 57, z: 75, distance: 14, turn: 0 }
/** La faccia del pannello, poco più in fuori del muro. */
const FACE = 77.26

/** Quanta parte di un pezzo della facciata è scura come le lettere: da x a x e da y a y, in metri. */
function written(page: Page, picture: Buffer, [fromX, toX]: readonly [number, number], [fromY, toY]: readonly [number, number]): Promise<number> {
  const camera = new Camera()
  camera.resize(SIZE.width, SIZE.height)
  camera.place(VIEW)
  const corners = [[fromX, fromY], [toX, fromY], [fromX, toY], [toX, toY]].map(([x, y]) => camera.toScreen(x, y, FACE))
  const left = Math.max(corners[0].x, corners[2].x), top = Math.max(corners[2].y, corners[3].y), right = Math.min(corners[1].x, corners[3].x), bottom = Math.min(corners[0].y, corners[1].y)
  return page.evaluate(async ({ image, area }) => {
    const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(image), (letter) => letter.charCodeAt(0))])), pen = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
    pen?.drawImage(bitmap, 0, 0)
    const data = pen?.getImageData(area.left, area.top, area.width, area.height).data ?? new Uint8ClampedArray()
    let dark = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] < 40 && data[i + 1] < 80 && data[i + 2] < 80) dark++
    return dark / (data.length / 4)
  }, { image: picture.toString('base64'), area: { left: Math.round(left), top: Math.round(top), width: Math.round(right - left), height: Math.round(bottom - top) } })
}
const address = (walls: 'high' | 'low'): string => `/dev/style?quality=medium&walls=${walls}&${Object.entries(VIEW).map(([name, value]) => `${name}=${value}`).join('&')}`

test('AS-42, AS-44: l’insegna c’è dal primo minuto, sopra la porta, e il nome si vede', () =>
  withPage(address('high'), async (page) => {
    const now = await stillShop(page), above = await written(page, now, [58.6, 60.1], [2.55, 2.95])
    assert.ok(above > 0.2, `sopra la porta è scura la parte ${above}`)
  }))

test('AS-54: con i muri abbassati l’insegna sta accanto alla porta, e davanti alla porta non c’è niente', () =>
  withPage(address('low'), async (page) => {
    const now = await stillShop(page), beside = await written(page, now, [56.2, 57.6], [0.2, 0.6]), door = await written(page, now, [58.1, 59.9], [0.2, 0.8])
    assert.ok(beside > 0.2, `accanto alla porta è scura la parte ${beside}`)
    assert.ok(door < 0.03, `nella porta è scura la parte ${door}`)
  }))
