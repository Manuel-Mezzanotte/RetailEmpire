// Disegna ciò che è stampato su una confezione (docs/tecnica/modelli.md, 7; AS-32, AS-33): il foglio del suo prodotto, con il nome nella
// lingua di chi gioca. Il foglio riempie tutto il quadrato; sulla confezione torna delle sue proporzioni, perché la forma le ha uguali.
import type { Letters, PackSheets, Paint, Step, Where } from '../shared/symbols/pack-sheets'
import { FONT, NARROW_FONT } from './labels'

/** I fogli di tutte le confezioni. Pesano, e all'ingresso del gioco non servono: si chiedono insieme ai modelli. */
export async function loadSheets(): Promise<PackSheets> {
  const { default: sheets } = await import('../shared/symbols/packs.json')
  return sheets as unknown as PackSheets
}

/** Il carattere si scrive grande e si rimpicciolisce: sotto un punto i browser non lo disegnano. */
const BIG = 100
/** Quanto spazio c'è fra due righe, rispetto a quanto è alta una maiuscola. */
const GAP = 0.35

/** Come si chiama un prodotto nella lingua di chi gioca: il nome corto dei cartellini, e quello intero. */
export interface Names { readonly label: string; readonly full: string }

/** Il foglio di un prodotto in un quadrato di `size` punti. `main`: il suo colore, quello del catalogo. */
export function drawSheet(pen: CanvasRenderingContext2D, { parts, packs }: PackSheets, product: string, main: string, names: Names, size: number): void {
  const { size: [width, height], second, steps } = packs[product]

  function draw(todo: readonly Step[], paints: Readonly<Record<string, Paint>>): void {
    const tint = (paint: Paint): string => paints[paint] ?? paint
    for (const step of todo) switch (step[0]) {
      case 'fill':
        pen.fillStyle = tint(step[1])
        pen.fill(new Path2D(step[2]))
        break
      case 'line':
        pen.strokeStyle = tint(step[1])
        pen.lineWidth = step[2]
        pen.stroke(new Path2D(step[3]))
        break
      case 'dots': {
        const [, paint, radius, spots] = step
        pen.fillStyle = tint(paint)
        pen.beginPath()
        for (let i = 0; i < spots.length; i += 2) {
          pen.moveTo(spots[i] + radius, spots[i + 1])
          pen.arc(spots[i], spots[i + 1], radius, 0, Math.PI * 2)
        }
        pen.fill()
        break
      }
      case 'clip':
        apart(() => {
          pen.clip(new Path2D(step[1]))
          draw(step[2], paints)
        })
        break
      case 'tile': {
        const [, everyX, everyY, timesX, timesY, each] = step
        for (let i = 0; i < timesX; i++) for (let j = 0; j < timesY; j++) apart(() => {
          pen.translate(i * everyX, j * everyY)
          draw(each, paints)
        })
        break
      }
      case 'use': {
        const [, part, x, y, scale, degrees, own] = step
        apart(() => {
          pen.translate(x, y)
          pen.rotate(degrees * Math.PI / 180)
          pen.scale(scale, scale)
          draw(parts[part], { ...paints, ...Object.fromEntries(Object.entries(own).map(([word, paint]) => [word, tint(paint)])) })
        })
        break
      }
      case 'name':
        write([[names.label]], tint, ...rest(step))
        break
      case 'full': {
        const words = names.full.split(' ')
        write(words.map((_, i) => [words.slice(0, i), words.slice(i)].filter((line) => line.length).map((line) => line.join(' '))), tint, ...rest(step))
        break
      }
      case 'text': {
        const [text, ...where] = rest(step)
        write([[text]], tint, ...where)
      }
    }
  }
  /** Una scritta grande quanto il suo riquadro permette. `ways`: i modi di dividerla in righe; vince quello che viene più grande. */
  function write(ways: readonly (readonly string[])[], tint: (paint: Paint) => string, paint: Paint, x: number, y: number, wide: number, high: number, where: Where, letters: Letters): void {
    pen.font = `600 ${BIG}px "${letters === 'narrow' ? NARROW_FONT : FONT}"`
    const capital = pen.measureText('H').actualBoundingBoxAscent
    const [{ lines, scale }] = ways.map((texts) => {
      const lines = texts.map((text) => ({ text, size: pen.measureText(text) })).map(({ text, size }) => ({ text, left: size.actualBoundingBoxLeft, long: size.actualBoundingBoxLeft + size.actualBoundingBoxRight }))
      return { lines, scale: Math.min(high / (capital * (lines.length + GAP * (lines.length - 1))), wide / Math.max(...lines.map(({ long }) => long))) }
    }).sort((a, b) => b.scale - a.scale)
    const tall = capital * scale, top = y + (high - tall * (lines.length + GAP * (lines.length - 1))) / 2
    pen.fillStyle = tint(paint)
    for (const [i, { text, left, long }] of lines.entries()) apart(() => {
      const spare = wide - long * scale
      pen.translate(x + left * scale + { left: 0, center: spare / 2, right: spare }[where], top + tall * (1 + i * (1 + GAP)))
      pen.scale(scale, scale)
      pen.fillText(text, 0, 0)
    })
  }
  function apart(paint: () => void): void {
    pen.save()
    paint()
    pen.restore()
  }

  apart(() => {
    pen.setTransform(size / width, 0, 0, size / height, 0, 0)
    pen.lineCap = pen.lineJoin = 'round'
    pen.textAlign = 'left'
    pen.textBaseline = 'alphabetic'
    draw(steps, { main, second })
  })
}

/** Le parole di un passo dopo la prima, che dice che cosa fare. */
function rest<Words extends readonly unknown[]>([, ...words]: readonly [unknown, ...Words]): Words { return words as unknown as Words }
