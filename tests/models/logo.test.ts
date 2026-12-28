// I file del logo (capitolo 9, da AS-130 a AS-134), che art/logo.py scrive al loro posto: le misure, il fondo trasparente e, nell'icona più
// piccola, i tre gradini. Come si vedono nella pagina lo guarda tests/ui/entry/logo.game.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { inflateSync } from 'node:zlib'

const read = (file: string): Buffer => readFileSync(path.resolve(import.meta.dirname, '../..', file))

interface Picture { readonly wide: number; readonly high: number; readonly alpha: (x: number, y: number) => number }

/** Un PNG a otto bit con la trasparenza, come lo scrive Blender. */
function png(file: Buffer): Picture {
  assert.equal(file.subarray(1, 4).toString(), 'PNG')
  const wide = file.readUInt32BE(16), high = file.readUInt32BE(20), packed: Buffer[] = []
  assert.deepEqual([...file.subarray(24, 26)], [8, 6], 'non ha otto bit e la trasparenza')
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) if (file.subarray(at + 4, at + 8).toString() === 'IDAT') packed.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)))
  const rows = inflateSync(Buffer.concat(packed)), long = wide * 4, out = Buffer.alloc(long * high)
  for (let y = 0; y < high; y++) for (let i = 0; i < long; i++) {
    const left = i < 4 ? 0 : out[y * long + i - 4], up = y ? out[(y - 1) * long + i] : 0, corner = y && i >= 4 ? out[(y - 1) * long + i - 4] : 0
    const guess = left + up - corner, [a, b, c] = [left, up, corner].map((near) => Math.abs(guess - near))
    const more = [0, left, up, (left + up) >> 1, a <= b && a <= c ? left : b <= c ? up : corner][rows[y * (long + 1)]]
    out[y * long + i] = rows[y * (long + 1) + 1 + i] + more
  }
  return { wide, high, alpha: (x, y) => out[(y * wide + x) * 4 + 3] }
}

/** Le immagini dentro un'icona, con la misura che l'icona dichiara. */
function inside(icon: Buffer): { readonly size: number; readonly picture: Picture }[] {
  assert.deepEqual([icon.readUInt16LE(0), icon.readUInt16LE(2)], [0, 1], 'non è un’icona')
  return Array.from({ length: icon.readUInt16LE(4) }, (_, i) => {
    const at = 6 + 16 * i, from = icon.readUInt32LE(at + 12)
    return { size: icon[at], picture: png(icon.subarray(from, from + icon.readUInt32LE(at + 8))) }
  })
}

const corners = ({ wide, high, alpha }: Picture): number[] => [alpha(0, 0), alpha(wide - 1, 0), alpha(0, high - 1), alpha(wide - 1, high - 1)]

test('AS-134: ci sono l’icona della scheda in tre misure, quella del telefono, il logo per il gioco e quelli con il nome accanto', () => {
  const icons = inside(read('src/app/favicon.ico'))
  assert.deepEqual(icons.map(({ size, picture: { wide, high } }) => [size, wide, high]), [[16, 16, 16], [32, 32, 32], [48, 48, 48]])
  for (const { size, picture } of icons) assert.equal(picture.alpha(0, 0), 0, `a ${size} punti il fondo non è trasparente`)

  // un telefono mette il nero dove l'icona è trasparente: questa è piena fino agli angoli
  const phone = png(read('src/app/apple-icon.png'))
  assert.deepEqual([phone.wide, phone.high, ...corners(phone)], [180, 180, 255, 255, 255, 255])

  const inGame = read('public/logo/logo.webp')
  assert.deepEqual([inGame.subarray(0, 4).toString(), inGame.subarray(8, 16).toString()], ['RIFF', 'WEBPVP8X'])
  assert.ok(inGame[20] & 0x10, 'il logo del gioco non è trasparente')
  assert.deepEqual([inGame.readUIntLE(24, 3) + 1, inGame.readUIntLE(27, 3) + 1], [256, 256])

  for (const name of ['logo', 'logo-name-on-light', 'logo-name-on-dark']) assert.deepEqual(corners(png(read(`art/logo/${name}.png`))), [0, 0, 0, 0], name)
})

test('AS-132: a 16 punti i tre gradini si leggono: tre altezze, ognuna larga almeno tre punti e più alta di quella prima', () => {
  const [{ picture: { wide, high, alpha } }] = inside(read('src/app/favicon.ico'))
  // per ogni colonna, da che riga in giù c'è l'oggetto
  const tops = Array.from({ length: wide }, (_, x) => { for (let y = 0; y < high; y++) if (alpha(x, y) > 127) return y; return high })
  const treads = [...new Set(tops)].map((top) => ({ top, long: tops.filter((one) => one === top).length })).filter(({ long }) => long >= 3)
  assert.equal(treads.length, 3, `le altezze sono ${tops.join(' ')}`)
  const [low, middle, tall] = treads.map(({ top }) => top)
  assert.ok(low - middle >= 3 && middle - tall >= 3, `i gradini cominciano alle righe ${low}, ${middle} e ${tall}`)
})
