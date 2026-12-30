// I file del logo (capitolo 9, da AS-130 a AS-134), che art/logo.py e art/logo_files.py scrivono al loro posto: le misure, il fondo
// trasparente e, nell'icona più piccola, la coroncina con la gemma. Come si vedono nella pagina lo guarda tests/ui/entry/logo.game.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { inflateSync } from 'node:zlib'

const read = (file: string): Buffer => readFileSync(path.resolve(import.meta.dirname, '../..', file))

interface Picture { readonly wide: number; readonly high: number; readonly alpha: (x: number, y: number) => number; readonly color: (x: number, y: number) => readonly [red: number, green: number, blue: number] }

/** Un PNG a otto bit con la trasparenza, come quelli dentro le icone. */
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
  const at = (x: number, y: number): number => (y * wide + x) * 4
  return { wide, high, alpha: (x, y) => out[at(x, y) + 3], color: (x, y) => [out[at(x, y)], out[at(x, y) + 1], out[at(x, y) + 2]] }
}

/** Le immagini dentro un'icona, con la misura che l'icona dichiara. */
function inside(icon: Buffer): { readonly size: number; readonly picture: Picture }[] {
  assert.deepEqual([icon.readUInt16LE(0), icon.readUInt16LE(2)], [0, 1], 'non è un’icona')
  return Array.from({ length: icon.readUInt16LE(4) }, (_, i) => {
    const at = 6 + 16 * i, from = icon.readUInt32LE(at + 12)
    return { size: icon[at], picture: png(icon.subarray(from, from + icon.readUInt32LE(at + 8))) }
  })
}

test('AS-134: ci sono l’icona della scheda in tre misure, quella del telefono, l’insegna e la busta', () => {
  const icons = inside(read('src/app/favicon.ico'))
  assert.deepEqual(icons.map(({ size, picture: { wide, high } }) => [size, wide, high]), [[16, 16, 16], [32, 32, 32], [48, 48, 48]])
  for (const { size, picture } of icons) assert.equal(picture.alpha(0, 0), 0, `a ${size} punti il fondo non è trasparente`)

  // un telefono mette il nero dove l'icona è trasparente: questa la trasparenza non ce l'ha proprio (tipo 2)
  const phone = read('src/app/apple-icon.png')
  assert.deepEqual([phone.readUInt32BE(16), phone.readUInt32BE(20), phone[25]], [180, 180, 2])

  for (const [name, heaviest] of [['sign', 80_000], ['bag', 15_000]] as const) {
    const file = read(`public/logo/${name}.webp`)
    assert.deepEqual([file.subarray(0, 4).toString(), file.subarray(8, 16).toString()], ['RIFF', 'WEBPVP8X'])
    assert.ok(file[20] & 0x10, `${name} non è trasparente`)
    assert.ok(file.length < heaviest, `${name} pesa ${file.length} byte`)
  }
})

test('AS-132: a 16 punti c’è solo la coroncina: tre punte gialle, e in mezzo la gemma blu', () => {
  const [{ picture: { wide, high, alpha, color } }] = inside(read('src/app/favicon.ico'))
  const seen = Array.from({ length: high }, (_, y) => Array.from({ length: wide }, (_, x) => {
    if (alpha(x, y) < 128) return ' '
    const [red, , blue] = color(x, y)
    return blue > red ? 'b' : 'g'
  }).join(''))
  const said = seen.join('\n'), rows = seen.map((row) => row.trim().split(/ +/).filter(Boolean).length)
  assert.equal(Math.max(...rows), 3, `le punte non sono tre:\n${said}`)
  const count = (letter: string): number => said.split(letter).length - 1
  assert.ok(count('b') >= 6, `la gemma non si vede:\n${said}`)
  assert.ok(count('g') > count('b') * 3, `il giallo è poco:\n${said}`)
  // la gemma sta in mezzo, col giallo da tutte e due le parti
  assert.ok(seen.some((row) => /g+b{2,}g+/.test(row)), said)
})
