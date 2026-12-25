// Disegna ciò che è stampato su una confezione (docs/tecnica/modelli.md, 7; AS-32, AS-33): il foglio del suo prodotto, con il nome corto nella
// lingua di chi gioca. Il foglio riempie tutto il quadrato; sulla confezione torna delle sue proporzioni, perché la forma le ha uguali.
import type { PackSheets, Paint, Step } from '../shared/symbols/pack-sheets'
import { FONT, NARROW_FONT } from './labels'

/** I fogli di tutte le confezioni. Pesano, e all'ingresso del gioco non servono: si chiedono insieme ai modelli. */
export async function loadSheets(): Promise<PackSheets> {
  const { default: sheets } = await import('../shared/symbols/packs.json')
  return sheets as unknown as PackSheets
}

/** Il carattere si scrive grande e si rimpicciolisce: sotto un punto i browser non lo disegnano. */
const BIG = 100

/** Il foglio di un prodotto in un quadrato di `size` punti. `main`: il suo colore, quello del catalogo. `name`: il suo nome corto. */
export function drawSheet(pen: CanvasRenderingContext2D, { parts, packs }: PackSheets, product: string, main: string, name: string, size: number): void {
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
      case 'text': {
        const [text, paint, x, y, wide, high, where, letters] = step[0] === 'name' ? [name, ...rest(step)] as const : rest(step)
        pen.font = `600 ${BIG}px "${letters === 'narrow' ? NARROW_FONT : FONT}"`
        const capital = pen.measureText('H').actualBoundingBoxAscent, { actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = pen.measureText(text)
        const scale = Math.min(high / capital, wide / (left + right)), spare = wide - (left + right) * scale
        pen.fillStyle = tint(paint)
        apart(() => {
          pen.translate(x + left * scale + { left: 0, center: spare / 2, right: spare }[where], y + (high + capital * scale) / 2)
          pen.scale(scale, scale)
          pen.fillText(text, 0, 0)
        })
      }
    }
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
