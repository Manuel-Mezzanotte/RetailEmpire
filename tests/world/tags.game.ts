// Le cifre sul cartello delle casse e i cartellini dei ripiani, come si vedono dalla telecamera (docs/tecnica/negozio-3d.md, 4.3). Il negozio
// è quello finto di `/dev/style`: le sue due casse sono nelle caselle 57 × 75 e 57 × 73 e guardano a est, il primo frigo a due ante copre le
// caselle 56 e 57 della riga 68 e guarda a sud.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { withPage } from '../setup/browser'
import { stillShop } from './pictures'

/** La finestra di `withPage`. */
const SIZE = { width: 1280, height: 720 }
/** Il cubo di una cassa che guarda a est: 36,5 centimetri verso il fronte e 37,5 verso nord, a 109 da terra. Il suo lato è di 21,5. */
const SIDE = 0.1075, middle = (z: number) => ({ x: 56.865, y: 1.092, z: z - 0.375 })
const CELLS = 24

/** Che colore hanno questi punti di una fotografia. */
const colorsAt = (page: Page, picture: Buffer, points: readonly (readonly number[])[]): Promise<number[][]> => page.evaluate(async ({ image, points }) => {
  const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(image), (letter) => letter.charCodeAt(0))])), pen = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
  pen?.drawImage(bitmap, 0, 0)
  const data = pen?.getImageData(0, 0, bitmap.width, bitmap.height).data ?? new Uint8ClampedArray()
  return points.map(([x, y]) => [...data.slice((y * bitmap.width + x) * 4, (y * bitmap.width + x) * 4 + 3)])
}, { image: picture.toString('base64'), points })

/**
 * La faccia del cubo che guarda a est, raddrizzata in una griglia di punti: `true` dove è scura come la cifra. Le righe vanno dall'alto in
 * basso e le colonne da sinistra a destra, come le vede chi sta davanti alla cassa.
 */
async function face(page: Page, picture: Buffer, view: Parameters<Camera['place']>[0], at: ReturnType<typeof middle>): Promise<boolean[][]> {
  const camera = new Camera()
  camera.resize(SIZE.width, SIZE.height)
  camera.place(view)
  const points = Array.from({ length: CELLS * CELLS }, (_, i) => {
    const across = ((i % CELLS) + 0.5) / CELLS - 0.5, down = (Math.floor(i / CELLS) + 0.5) / CELLS - 0.5
    // chi guarda la faccia da est ha il nord a destra
    const { x, y } = camera.toScreen(at.x + SIDE, at.y - down * SIDE * 1.8, at.z - across * SIDE * 1.8)
    return [Math.round(x), Math.round(y)]
  })
  const dark = (await colorsAt(page, picture, points)).map(([red]) => red < 130)
  return Array.from({ length: CELLS }, (_, row) => dark.slice(row * CELLS, (row + 1) * CELLS))
}
/** La cifra in una faccia: quanti punti ha sopra e sotto la metà, e a quale colonna sta il mezzo di ognuna delle due parti. */
function digit(dark: readonly (readonly boolean[])[]): { above: number; below: number; aboveAt: number; belowAt: number } {
  const half = (from: number, to: number): [number, number] => {
    let count = 0, sum = 0
    for (let row = from; row < to; row++) for (let col = 0; col < CELLS; col++) if (dark[row][col]) { count++; sum += col }
    return [count, sum / count]
  }
  const [above, aboveAt] = half(0, CELLS / 2), [below, belowAt] = half(CELLS / 2, CELLS)
  return { above, below, aboveAt, belowAt }
}

test('CO-123: sul cartello di ogni cassa si legge il suo numero, dritto e non allo specchio', async () => {
  for (const [number, z] of [[1, 74.5], [2, 72.5]] as const) {
    const at = middle(z), view = { x: at.x, z: at.z, distance: 4, turn: Math.PI / 2 }
    await withPage(`/dev/style?quality=medium&${Object.entries(view).map(([name, value]) => `${name}=${value}`).join('&')}`, async (page) => {
      const dark = await face(page, await stillShop(page), view, at), { above, below, aboveAt, belowAt } = digit(dark), seen = `\n${dark.map((row) => row.map((one) => (one ? '#' : '.')).join('')).join('\n')}`
      assert.ok(above + below > 60 && above + below < 280, `sulla cassa ${number} non si legge una cifra: ${seen}`)
      // l'1 ha il baffo in alto a sinistra e la base in basso; il 2 in alto finisce a destra, e in basso torna a sinistra
      if (number === 1) assert.ok(aboveAt < belowAt - 0.4 && above < below, `la cassa 1 si legge male: ${aboveAt} ${belowAt} ${seen}`)
      else assert.ok(aboveAt > belowAt + 0.4, `la cassa 2 si legge male: ${aboveAt} ${belowAt} ${seen}`)
    })
  }
})

/** Il cartellino di un ripiano del primo frigo: largo 17 centimetri e alto 7,5, un centimetro più su del suo piano, inclinato di 0,35 radianti. */
const TAG = { width: 0.17, height: 0.075, lean: 0.35 }, FRIDGE = { x: 56, z: 67.5 }
/** Quanti punti si guardano in un cartellino: uno ogni mezzo centimetro. */
const ACROSS = 34, DOWN = 15

/** Un rettangolo di un cartellino raddrizzato, dall'alto in basso e da sinistra a destra; `left`: quanto comincia a sinistra del prezzo. */
async function sheet(page: Page, picture: Buffer, view: Parameters<Camera['place']>[0], { x, board }: { readonly x: number; readonly board: number }, left = 0): Promise<number[][][]> {
  const camera = new Camera()
  camera.resize(SIZE.width, SIZE.height)
  camera.place(view)
  const points = Array.from({ length: ACROSS * DOWN }, (_, i) => {
    const across = ((i % ACROSS) + 0.5) * 0.005 - TAG.width / 2 - left, down = (Math.floor(i / ACROSS) + 0.5) * 0.005
    // il bordo dell'asse sta 31,4 centimetri davanti al centro del frigo, e il cartellino mezzo centimetro più in là
    const { x: h, y: v } = camera.toScreen(FRIDGE.x + x + across, board + 0.01 - down * Math.cos(TAG.lean), FRIDGE.z + 0.319 + down * Math.sin(TAG.lean))
    return [Math.round(h), Math.round(v)]
  })
  const colors = await colorsAt(page, picture, points)
  return Array.from({ length: DOWN }, (_, row) => colors.slice(row * ACROSS, (row + 1) * ACROSS))
}
const isDark = ([red]: readonly number[]): boolean => red < 130, isWhite = ([red, green, blue]: readonly number[]): boolean => Math.min(red, green, blue) > 185 && Math.max(red, green, blue) - Math.min(red, green, blue) < 40
/** `#` scuro, `.` bianco, `o` colorato. */
const drawn = (rows: readonly (readonly number[][])[]): string => `\n${rows.map((row) => row.map((one) => (isDark(one) ? '#' : isWhite(one) ? '.' : 'o')).join('')).join('\n')}`

test('AS-37: da vicino un cartellino è bianco, con le cifre scure e in basso una riga del colore del prodotto; se il ripiano è vuoto accanto c’è il pittogramma', async () => {
  const view = { x: 56, z: 67, distance: 4, turn: 0 }
  await withPage(`/dev/style?quality=medium&${Object.entries(view).map(([name, value]) => `${name}=${value}`).join('&')}`, async (page) => {
    const picture = await stillShop(page)
    // il latte fresco, blu, sta sui ripiani dell'anta di sinistra; il burro, giallo, sul terzo dell'altra, ed è finito
    const milk = await sheet(page, picture, view, { x: -0.468, board: 1.168 }), butter = await sheet(page, picture, view, { x: 0.468, board: 0.835 })
    for (const [name, rows, line] of [['latte', milk, ([red, , blue]: readonly number[]) => blue - red > 60], ['burro', butter, ([red, , blue]: readonly number[]) => red - blue > 60]] as const) {
      const seen = `${name}: ${drawn(rows)}`
      // la riga: alta poco più di un centimetro, da un lato all'altro
      assert.ok(rows[13].slice(2, -2).every(line), `manca la riga del colore del prodotto, ${seen}`)
      // la carta: sopra le cifre e ai lati è bianca
      assert.ok(rows[1].slice(2, -2).every(isWhite) && rows.slice(1, 11).every((row) => isWhite(row[1]) && isWhite(row[ACROSS - 2])), `la carta non è bianca, ${seen}`)
      // il prezzo: «1,60 €» e «3,10 €» fanno almeno quattro macchie scure una accanto all'altra, in mezzo
      const inked = Array.from({ length: ACROSS }, (_, col) => rows.slice(2, 11).some((row) => isDark(row[col]))), spots = inked.filter((dark, col) => dark && !inked[col - 1]).length
      assert.ok(spots >= 4 && inked.filter(Boolean).length > 14, `il prezzo non si legge, ${seen}`)
    }
    // a sinistra del burro c'è un quadrato giallo con dentro un disco scuro, e nel disco il disegno; a sinistra del latte, che c'è ancora, niente
    const yellow = ([red, , blue]: readonly number[]): boolean => red - blue > 60
    /** Quanti punti del quadrato, fra quelli lontani così dal suo mezzo, sono come dice `like`: da 0 a 1. Il disco arriva a 6,8 punti. */
    const part = (rows: readonly (readonly number[][])[], from: number, to: number, like: (one: readonly number[]) => boolean): number => {
      const cells = rows.flatMap((row, down) => row.slice(-DOWN).filter((_, across) => { const away = Math.hypot(across - 7, down - 7); return away >= from && away < to && (away < 7 || across > 7) }))
      return cells.filter(like).length / cells.length
    }
    const beside = await sheet(page, picture, view, { x: 0.468, board: 0.835 }, TAG.width), seen = `accanto al burro: ${drawn(beside)}`
    assert.ok(part(beside, 8.4, 11, yellow) > 0.8, `manca il quadrato giallo ${seen}`)
    assert.ok(part(beside, 5, 6.2, isDark) > 0.8, `manca il disco scuro ${seen}`)
    assert.ok(part(beside, 0, 4, yellow) > 0.2 && part(beside, 0, 4, isDark) > 0.1, `nel disco non c’è un disegno ${seen}`)
    const nothing = await sheet(page, picture, view, { x: -0.468, board: 1.168 }, TAG.width)
    assert.equal(part(nothing, 0, 11, yellow), 0)
  })
})
