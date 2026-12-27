// Le cifre sul cartello delle casse e i cartellini dei ripiani, come si vedono dalla telecamera (docs/tecnica/negozio-3d.md, 4.3). Il negozio
// è quello finto di `/dev/style`: le sue due casse sono nelle caselle 57 × 75 e 57 × 73 e guardano a est, il primo frigo a due ante copre le
// caselle 56 e 57 della riga 68 e guarda a sud.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright-core'
import { Camera } from '../../src/world/camera'
import { fontOf } from '../../src/world/labels'
import { withPage } from '../setup/browser'
import { colorsAt, photo, still, stillShop } from './pictures'

/** La finestra di `withPage`. */
const SIZE = { width: 1280, height: 720 }
/** Il cubo di una cassa che guarda a est: 36,5 centimetri verso il fronte e 37,5 verso nord, a 109 da terra. Il suo lato è di 21,5. */
const SIDE = 0.1075, middle = (z: number) => ({ x: 56.865, y: 1.092, z: z - 0.375 })
const CELLS = 24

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

/**
 * Un rettangolo di un cartellino raddrizzato, dall'alto in basso e da sinistra a destra; `left`: quanto comincia a sinistra del prezzo. Quello del
 * ripiano più basso è quasi sdraiato davanti alla soglia: il suo bordo di sopra sta a 18 centimetri da terra, e guarda in su di 1,38 radianti.
 */
async function sheet(page: Page, picture: Buffer, view: Parameters<Camera['place']>[0], { x, board, lean = TAG.lean }: { readonly x: number; readonly board: number; readonly lean?: number }, left = 0): Promise<number[][][]> {
  const camera = new Camera()
  camera.resize(SIZE.width, SIZE.height)
  camera.place(view)
  const points = Array.from({ length: ACROSS * DOWN }, (_, i) => {
    const across = ((i % ACROSS) + 0.5) * 0.005 - TAG.width / 2 - left, down = (Math.floor(i / ACROSS) + 0.5) * 0.005
    // il bordo dell'asse sta 31,4 centimetri davanti al centro del frigo, e il cartellino mezzo centimetro più in là
    const { x: h, y: v } = camera.toScreen(FRIDGE.x + x + across, board + 0.01 - down * Math.cos(lean), FRIDGE.z + 0.319 + down * Math.sin(lean))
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

/** Le colonne e le righe di un cartellino in cui c'è dell'inchiostro, sopra la riga colorata: da dove a dove, e quante macchie una accanto all'altra. */
function inkOn(rows: readonly (readonly number[][])[]): { readonly wide: number; readonly high: number; readonly spots: number } {
  const paper = rows.slice(1, 12), across = Array.from({ length: ACROSS }, (_, col) => paper.some((row) => isDark(row[col]))), down = paper.map((row) => row.some(isDark))
  const long = (inked: readonly boolean[]): number => inked.lastIndexOf(true) - inked.indexOf(true) + 1
  return { wide: long(across), high: long(down), spots: across.filter((dark, col) => dark && !across[col - 1]).length }
}

test('SO-02, AS-37: un prezzo cambiato si vede su ogni ripiano di quel prodotto, anche su quello vuoto dentro il frigo; i cartellini degli altri restano uguali punto per punto', async () => {
  // il primo frigo di `full-plan`: dietro l'anta di sinistra cinque ripiani di latte, l'ultimo vuoto; dietro l'altra yogurt, yogurt, burro finito, mozzarella e panna
  const view = { x: 56, z: 67, distance: 4, turn: 0 }, boards = [1.5005, 1.168, 0.8355, 0.503], lowest = { board: 0.17, lean: 1.38 }
  const milk = [...boards.map((board) => ({ x: -0.468, board })), { x: -0.468, ...lowest }], others = [...boards.map((board) => ({ x: 0.468, board })), { x: 0.468, ...lowest }]
  await withPage(`/dev/style?game=full-plan&quality=medium&${Object.entries(view).map(([name, value]) => `${name}=${value}`).join('&')}&do=${encodeURIComponent(JSON.stringify([[2, { do: 'price.set', product: 'fresh-milk', price: 1600 }]]))}&still`, async (page) => {
    await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
    const all = async (picture: Buffer, which: typeof milk) => { const sheets = []; for (const one of which) sheets.push(await sheet(page, picture, view, one)); return sheets }
    const first = await still(page), before = { milk: await all(first, milk), others: await all(first, others) }
    for (const rows of before.milk) assert.ok(inkOn(rows).wide < 26, `«1,60 €» è troppo largo: ${drawn(rows)}`)
    await page.keyboard.press('Space')
    const changed = await photo(page, 'il prezzo del latte non cambia', async (now) => inkOn(await sheet(page, now, view, milk[0])).wide >= 27), after = { milk: await all(changed, milk), others: await all(changed, others) }
    // «16,00 €» ha una cifra in più: riempie il cartellino da un lato all'altro, ed è un po' più basso
    for (const rows of after.milk) { const { wide, high, spots } = inkOn(rows); assert.ok(wide >= 27 && high >= 5 && spots >= 5, `un cartellino del latte non dice «16,00 €»: ${drawn(rows)}`) }
    assert.deepEqual(after.others.map(drawn), before.others.map(drawn))
  })
})

test('AS-37: un prezzo lungo si rimpicciolisce ma si legge: le cifre di «129,90 €» sono alte almeno due centimetri e mezzo, metà di quelle di «1,60 €»', async () => {
  await withPage('/dev/style?still', async (page) => {
    await page.locator('output').filter({ hasText: 'pronto' }).waitFor({ state: 'attached', timeout: 60_000 })
    const long = await page.evaluate(({ font, texts }) => { const pen = new OffscreenCanvas(1, 1).getContext('2d'); if (!pen) throw new Error('niente canvas'); pen.font = font; return texts.map((text) => pen.measureText(text).width / 1000) }, { font: fontOf(1000), texts: ['1,60\u00a0€', '129,90\u00a0€'] })
    // il posto del testo: 17 centimetri per 6,2, meno un decimo in larghezza e un sesto in altezza; una maiuscola è alta 0,686 volte il carattere
    const [usual, longest] = long.map((one) => Math.min(0.0521, (0.153 / one) * 0.686))
    assert.ok(longest >= 0.025 && longest >= usual / 2, `${usual} e ${longest} metri`)
  })
})
