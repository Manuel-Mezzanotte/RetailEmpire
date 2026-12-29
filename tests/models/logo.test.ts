// I file del logo (capitolo 9, da AS-130 a AS-134), che art/logo.py scrive al loro posto: le misure, il fondo trasparente e, nell'icona più
// piccola, i tre gradini. Come si vedono nella pagina lo guarda tests/ui/entry/logo.game.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { inflateSync } from 'node:zlib'

const read = (file: string): Buffer => readFileSync(path.resolve(import.meta.dirname, '../..', file))

interface Picture { readonly wide: number; readonly high: number; readonly alpha: (x: number, y: number) => number; readonly color: (x: number, y: number) => readonly [red: number, green: number, blue: number] }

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

/** I colori del logo, chiari o in ombra: petrolio, arancio e crema. */
type Paint = 'petrol' | 'orange' | 'cream' | 'none'
function paintAt({ alpha, color }: Picture, x: number, y: number): Paint {
  if (alpha(x, y) < 128) return 'none'
  const [red, green, blue] = color(x, y)
  if (green > red * 1.2 && blue > red) return 'petrol'
  // l'arancio ha poco blu, la crema ne ha quasi quanto il rosso
  return blue < red * 0.5 ? 'orange' : 'cream'
}
/** Che cosa s'incontra scendendo lungo una colonna, saltando i bordi sfumati: ogni tratto con la riga in cui comincia e quella in cui finisce. */
function down(picture: Picture, x: number): { readonly paint: Paint; readonly from: number; readonly to: number }[] {
  const runs: { paint: Paint; from: number; to: number }[] = []
  for (let y = 0; y < picture.high; y++) {
    const paint = paintAt(picture, x, y), last = runs.at(-1)
    if (last?.paint === paint) last.to = y
    else runs.push({ paint, from: y, to: y })
  }
  return runs.filter(({ paint, from, to }) => paint !== 'none' && to - from >= 6)
}

test('AS-133: tre scaffali sempre più alti, con uno, due e tre ripiani; sotto le arance nelle loro cassette, poi le scatole, in cima le bottiglie', () => {
  const logo = png(read('art/logo/logo.png')), said = (x: number): string => down(logo, x).map(({ paint }) => paint).join(' ')
  const SIDES = [430, 708, 940]
  // il fianco destro di ognuno: petrolio, e davanti la punta di un'asse color crema per ogni ripiano
  assert.deepEqual(SIDES.map((x) => down(logo, x).filter(({ paint }) => paint === 'cream').length), [1, 2, 3])
  const tops = [200, 450, 800].map((x) => down(logo, x)[0].from)
  assert.ok(tops[0] - tops[1] > 100 && tops[1] - tops[2] > 100, `cominciano alle righe ${tops.join(', ')}`)
  // la merce, dall'alto in basso, in mezzo a ogni scaffale
  assert.match(said(258), /^(petrol )+orange cream$/, 'le arance dentro la cassetta')
  assert.match(said(620), /^petrol orange cream orange cream (petrol )?orange cream$/, 'una scatola arancio con la fascia crema, l’asse, e sotto le arance')
  assert.match(said(774), /^petrol orange (petrol )?cream petrol cream orange cream orange cream$/, 'una bottiglia col tappo e l’etichetta, l’asse, una scatola crema con la fascia arancio, l’asse, le arance')
  // le arance sono tonde: la fila in fondo spunta con tre gobbe. E il tappo è più stretto della bottiglia
  const row = (y: number, from: number, to: number, paint: Paint): number[] => Array.from({ length: to - from }, (_, i) => (paintAt(logo, from + i, y) === paint ? '#' : ' ')).join('').split(/ +/).map(({ length }) => length).filter((long) => long > 15)
  assert.equal(row(712, 140, 400, 'orange').length, 3, 'le arance in fondo')
  const [cap] = row(205, 780, 872, 'orange'), [bottle] = row(260, 780, 872, 'cream')
  assert.ok(cap < bottle * 0.6, `il tappo è largo ${cap} punti e la bottiglia ${bottle}`)
})

test('AS-130: è un oggetto fotografato in prospettiva: lo stesso colore è chiaro alla luce e scuro in ombra, e gli spigoli non sono paralleli', () => {
  const logo = png(read('art/logo/logo.png')), light = (x: number, y: number): number => { assert.equal(paintAt(logo, x, y), 'petrol', `${x}, ${y}`); return logo.color(x, y).reduce((sum, part) => sum + part, 0) / 3 }
  // di petrolio, tutto della stessa vernice: il cielo dello scaffale più alto, il suo fianco e il fondo dietro le bottiglie
  const [top, side, inside] = [light(800, 100), light(650, 250), light(887, 172)]
  assert.ok(top > side + 8 && side > inside + 15, `sopra ${top}, di fianco ${side}, dentro ${inside}`)
  // le tre assi dello scaffale più alto, dove finiscono in basso a sinistra e a destra: la telecamera le guarda dall'alto e da vicino, e più
  // sono in basso più pendono. In un disegno piatto, o fotografato senza prospettiva, penderebbero uguale
  const ends = (x: number): number[] => { const creams = down(logo, x).filter(({ paint }) => paint === 'cream'); return [400, 583, 748].map((near) => creams.find(({ to }) => Math.abs(to - near) < 20)?.to ?? NaN) }
  const left = ends(833), right = ends(920), slopes = left.map((y, i) => y - right[i])
  assert.ok(slopes[0] > 5 && slopes[1] >= slopes[0] + 2 && slopes[2] >= slopes[1] + 2, `le assi scendono di ${slopes.join(', ')} punti`)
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
