// Le etichette delle confezioni e dei colli (docs/tecnica/negozio-3d.md, 4.3; AS-32…34). Le scrive il gioco nella lingua di chi gioca: il
// colore del prodotto, un pittogramma più grande del nome, il nome corto in maiuscolo e una fascia di un secondo colore.
import { DARK_INK } from '../shared/tints'
import type { Shape } from './model'
import { bytesOf } from './palette'

/** Il carattere del gioco (AS-39). */
export const FONT = 'Archivo', NARROW_FONT = 'Archivo Condensed'
const WEIGHT = 600

export interface Label {
  /** Il nome corto, già in maiuscolo e nella lingua giusta. */
  readonly text: string
  readonly main: string
  readonly second: string
  /** Un tracciato in un quadrato di 24 × 24, di un colore solo. */
  readonly symbol: string
  /** Quanto è larga rispetto a quanto è alta, sulla confezione vera. */
  readonly aspect: number
  /** Fa il giro di una forma tonda: davanti se ne vede solo una parte. */
  readonly round: boolean
}

/** Un rettangolo dell'etichetta: x e y del centro, larghezza, altezza. L'etichetta è alta 1 e larga `aspect`. */
interface Room { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
export interface LabelPlan {
  readonly symbol: { readonly x: number; readonly y: number; readonly radius: number }
  readonly text: Room & { readonly upright: boolean; readonly lines: readonly string[]; readonly size: number }
  /** Quanto è alta la fascia, in basso. */
  readonly band: number
}

/** I simboli sono tracciati in un quadrato di 24 × 24. */
export const SYMBOL = 24
const BAND = 0.12
/** Sopra questa larghezza il pittogramma sta a sinistra del nome; più stretta di così, il nome va in verticale. */
const WIDE = 1.9, TALL = 0.4
/** Quanta parte dell'etichetta si usa: su una forma tonda solo quella che si vede di fronte. */
const FRONT = { round: 0.7, flat: 0.9 }
const LINE = 1.04

/** Dove vanno pittogramma e nome, e quanto è grande la scritta. `measure`: quanto è largo un testo alto 1. */
export function planLabel({ text, aspect, round }: Pick<Label, 'text' | 'aspect' | 'round'>, measure: (text: string) => number): LabelPlan {
  const safe = aspect * (round ? FRONT.round : FRONT.flat), high = 1 - BAND
  const fit = (room: Room, upright: boolean): LabelPlan['text'] => {
    const along = upright ? room.height : room.width, across = upright ? room.width : room.height
    let best = { lines: [text] as readonly string[], size: 0 }
    const words = text.split(' ')
    for (let count = 1; count <= Math.min(3, words.length); count++) {
      const lines = inLines(words, count), size = Math.min(across / count / LINE, along / Math.max(...lines.map(measure)))
      if (size > best.size) best = { lines, size }
    }
    return { ...room, upright, ...best }
  }
  if (aspect > WIDE) {
    // bassa e larga: il pittogramma a sinistra, il nome accanto
    const radius = Math.min(high * 0.4, safe * 0.2), left = aspect / 2 - safe / 2, gap = radius * 0.35
    return {
      band: BAND, symbol: { x: left + radius, y: high / 2, radius },
      text: fit({ x: left + radius * 2 + gap + (safe - radius * 2 - gap) / 2, y: high / 2, width: safe - radius * 2 - gap, height: high * 0.62 }, false),
    }
  }
  const upright = aspect < TALL
  const radius = Math.min(high * (upright ? 0.14 : 0.29), safe * 0.42), top = 0.05
  const from = top + radius * 2 + 0.03
  return { band: BAND, symbol: { x: aspect / 2, y: top + radius, radius }, text: fit({ x: aspect / 2, y: (from + high) / 2, width: safe, height: high - from - 0.02 }, upright) }
}

/** Il quadrato con il disco e il suo pittogramma, su un'etichetta disegnata in un quadrato di lato 1: il centro, e metà dei lati. */
export function symbolOn(label: Pick<Label, 'aspect' | 'round'>): { readonly x: number; readonly y: number; readonly halfX: number; readonly halfY: number } {
  const { x, y, radius } = planLabel({ ...label, text: '' }, () => 1).symbol, half = radius * AROUND
  return { x: x / label.aspect, y, halfX: half / label.aspect, halfY: half }
}
/** Quanto colore resta intorno al disco. */
const AROUND = 1.1

/** Divide le parole in `count` righe più pari che si può. */
export function inLines(words: readonly string[], count: number): string[] {
  if (count === 1) return [words.join(' ')]
  let best: string[] = [], shortest = Infinity
  for (let first = 1; first <= words.length - count + 1; first++) {
    const lines = [words.slice(0, first).join(' '), ...inLines(words.slice(first), count - 1)], longest = Math.max(...lines.map(({ length }) => length))
    if (longest < shortest) { shortest = longest; best = lines }
  }
  return best
}

/** Bianca o scura, quella che si legge meglio (AS-21). */
export function inkOn(color: string): string { return contrast(color, '#ffffff') >= contrast(color, DARK_INK) ? '#ffffff' : DARK_INK }
export function contrast(a: string, b: string): number {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}
/** Quanto è chiaro un colore, come lo misurano i siti accessibili (WCAG 2). */
function light(color: string): number {
  const [red, green, blue] = bytesOf(color).map((byte) => { const part = byte / 255; return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** Disegna un'etichetta in un quadrato di `size` punti, già stretta o allargata quanto serve perché sulla confezione torni giusta. */
export function drawLabel(pen: CanvasRenderingContext2D, label: Label, size: number): void {
  const { aspect, main, second } = label, ink = inkOn(main)
  const plan = planLabel(label, (text) => { pen.font = fontOf(100); return pen.measureText(text).width / 100 })
  pen.setTransform(size / aspect, 0, 0, size, 0, 0)
  pen.fillStyle = main
  pen.fillRect(0, 0, aspect, 1)
  pen.fillStyle = second
  pen.fillRect(0, 1 - plan.band, aspect, plan.band)
  const { x, y, radius } = plan.symbol
  // il pittogramma sta su un disco del colore della scritta: così si stacca da qualunque colore
  pen.fillStyle = ink
  pen.beginPath()
  pen.arc(x, y, radius, 0, Math.PI * 2)
  pen.fill()
  pen.save()
  pen.translate(x, y)
  pen.scale((radius * 1.36) / SYMBOL, (radius * 1.36) / SYMBOL)
  pen.translate(-SYMBOL / 2, -SYMBOL / 2)
  pen.fillStyle = main
  pen.fill(new Path2D(label.symbol))
  pen.restore()
  pen.save()
  pen.translate(plan.text.x, plan.text.y)
  if (plan.text.upright) pen.rotate(-Math.PI / 2)
  pen.fillStyle = ink
  pen.textAlign = 'center'
  pen.textBaseline = 'alphabetic'
  // il carattere si scrive grande e si rimpicciolisce: sotto un punto i browser non lo disegnano
  pen.scale(plan.text.size / 100, plan.text.size / 100)
  pen.font = fontOf(100)
  plan.text.lines.forEach((line, i) => pen.fillText(line, 0, ((i - (plan.text.lines.length - 1) / 2) * LINE + CAPITALS / 2) * 100))
  pen.restore()
}
export const fontOf = (size: number): string => `${WEIGHT} ${size}px "${FONT}"`
/** Quanto sono alte le maiuscole di Archivo rispetto al carattere. */
export const CAPITALS = 0.686

/** Prima di disegnare si aspetta il carattere del gioco: altrimenti il browser ne usa un altro. */
export async function loadFonts(): Promise<void> {
  await Promise.all([FONT, NARROW_FONT].flatMap((family) => [400, WEIGHT].map((weight) => document.fonts.load(`${weight} 32px "${family}"`))))
}

/** Una faccia guarda di traverso se la sua normale si scosta così da tutti e due gli assi; se lo fa questa parte dell'etichetta, la forma è tonda. */
const ASKEW = 0.25, ROUND = 0.3

/** Quanto è grande davvero l'etichetta intera di una forma, in metri, e se le gira intorno. `null`: non ne ha. */
export function labelSize(shape: Shape): { readonly width: number; readonly height: number; readonly round: boolean } | null {
  const { at, label, index, normals } = shape
  if (!label) return null
  let width = 0, height = 0, area = 0, askew = 0
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]]
    const u1 = label[b * 2] - label[a * 2], v1 = label[b * 2 + 1] - label[a * 2 + 1], u2 = label[c * 2] - label[a * 2], v2 = label[c * 2 + 1] - label[a * 2 + 1]
    const turned = u1 * v2 - u2 * v1
    if (Math.abs(turned) < 1e-8) continue
    let wide = 0, tall = 0
    for (let k = 0; k < 3; k++) {
      const p = at[b * 3 + k] - at[a * 3 + k], q = at[c * 3 + k] - at[a * 3 + k]
      wide += ((p * v2 - q * v1) / turned) ** 2
      tall += ((q * u1 - p * u2) / turned) ** 2
    }
    const weight = Math.abs(turned)
    width += Math.sqrt(wide) * weight; height += Math.sqrt(tall) * weight; area += weight
    const across = normals[a * 4] + normals[b * 4] + normals[c * 4], along = normals[a * 4 + 2] + normals[b * 4 + 2] + normals[c * 4 + 2]
    if (Math.min(Math.abs(across), Math.abs(along)) > ASKEW * Math.hypot(across, along)) askew += weight
  }
  return area ? { width: width / area, height: height / area, round: askew / area > ROUND } : null
}
