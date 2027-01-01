// L'insegna del negozio (docs/progetto/9-aspetto.md, da AS-43 a AS-45; docs/tecnica/negozio-3d.md, 4.3): un pannello bianco con il simbolo
// nel suo tondo e il nome in rilievo, e sotto una striscia. I pezzi vengono da `sign.glb`, tutti solidi: qui si mettono in fila e si
// fondono in una forma sola, che serve per ogni ingresso.
import { Group } from 'three'
import type { Material } from 'three'
import type { Zone } from '../shared/models'
import symbols from '../shared/symbols/shop.json'
import type { Company } from './furniture'
import { colorOf } from './furniture'
import { CAPITALS, fontOf } from './labels'
import type { Wardrobe } from './materials'
import type { Pack, Shape } from './model'
import type { Palette } from './palette'
import { SERIES, Series } from './series'

/** Una scritta con le maiuscole alte 1: quanto è larga, quanto arriva in alto e quanto scende sotto la riga. */
export interface Ink { readonly wide: number; readonly above: number; readonly below: number }

/** Il pannello dell'insegna di partenza, in metri: la larghezza segue il nome (AS-45). */
export const PANEL = { widest: 6, narrowest: 2, high: 0.8, thick: 0.1 }
/** Le maiuscole sono alte così, e mai meno di così. */
const TALL = 0.42, LEAST = 0.3
/** Dove finisce la striscia in basso. */
const STRIP_TOP = 0.11
/** Il tondo; quanto è grande il simbolo rispetto al suo raggio; l'aria ai lati, fra tondo e nome, e sopra gli accenti. */
const RADIUS = 0.25, SYMBOL = RADIUS * 1.5, MARGIN = 0.15, GAP = 0.16, AIR = 0.012
/** In mezzo allo spazio sopra la striscia stanno in fila il tondo e il nome. */
const MIDDLE = (STRIP_TOP + PANEL.high) / 2
/** Quanto il tondo esce dal pannello. Ogni pezzo entra di un filo in ciò che lo tiene: il suo dietro è aperto. */
const DISC_OUT = 0.03
export const SUNK = 0.002

/** Dove va ogni cosa: x dal mezzo del pannello, y dal suo bordo in basso. */
export interface SignPlan {
  readonly wide: number
  readonly disc: { readonly x: number; readonly y: number }
  /** Da dove comincia il nome, la sua riga, quanto sono alte le maiuscole, e quanto si stringono le lettere: 1, niente. */
  readonly name: { readonly x: number; readonly y: number; readonly tall: number; readonly narrow: number } | null
}

export function planSign(ink: Ink): SignPlan {
  const room = PANEL.widest - MARGIN * 2 - RADIUS * 2 - GAP
  // l'anello di una «Å» resta nel pannello; gli altri accenti, e le code, ci stanno già
  const most = Math.min(TALL, (PANEL.high - AIR - MIDDLE) / (ink.above - 0.5))
  // un nome che non ci sta si rimpicciolisce metà in altezza e metà stringendosi; arrivato a 30 cm si stringe e basta
  const fits = Math.min(1, room / (ink.wide * most)), tall = Math.max(LEAST, most * Math.sqrt(fits)), narrow = Math.min(1, room / (ink.wide * tall))
  const long = ink.wide * tall * narrow, all = RADIUS * 2 + (long ? GAP + long : 0)
  return {
    wide: Math.max(PANEL.narrowest, all + MARGIN * 2),
    disc: { x: RADIUS - all / 2, y: MIDDLE },
    name: long ? { x: RADIUS * 2 + GAP - all / 2, y: MIDDLE - tall / 2, tall, narrow } : null,
  }
}

/** Quanto si avvicinano due lettere, come «AV», con le maiuscole alte 1. Nel modello non è scritto: lo sa il carattere, e glielo si chiede. */
export type Kern = (before: string, after: string) => number
/** La misura con cui si chiede: grande, così il browser non arrotonda. */
const BIG = 200
export function kerning(): Kern {
  const pen = document.createElement('canvas').getContext('2d')
  if (!pen) return () => 0
  pen.font = fontOf(BIG)
  const wide = (text: string): number => pen.measureText(text).width
  return (before, after) => (wide(before + after) - wide(before) - wide(after)) / (CAPITALS * BIG)
}

/** Un pezzo e il suo posto. In larghezza si ingrandisce di `wide`, in altezza e in spessore di `tall`. */
export interface Part { readonly shape: Shape; readonly x: number; readonly y: number; readonly z: number; readonly wide: number; readonly tall: number }
/** Ciò che una lettera dice di sé (modelli.md, 3.2): con l'accento è fatta di altri due pezzi. */
interface Letter { readonly wide: number; readonly base?: string; readonly accent?: string; readonly at?: readonly [number, number] }
export const shapeOf = ({ pieces }: Pack, name: string): Shape => {
  const shape = pieces.get(name)?.near.opaque
  if (!shape) throw new Error(`in sign.glb manca «${name}»`)
  return shape
}

/** Il nome in fila, con le maiuscole alte 1: comincia a 0 e sta sulla riga. */
export function lineUp(pack: Pack, text: string, kern: Kern): { readonly parts: readonly Part[]; readonly ink: Ink } {
  const parts: Part[] = []
  let x = 0, before = ''
  for (const sign of text) {
    const name = `char_${(sign.codePointAt(0) ?? 0).toString(16).padStart(4, '0')}`, { wide, base = name, accent, at: [right, up] = [0, 0] } = (pack.notes.get(name) ?? { wide: 0 }) as unknown as Letter
    if (before) x += kern(before, sign)
    // lo spazio è solo un punto
    if (pack.pieces.has(base)) parts.push({ shape: shapeOf(pack, base), x, y: 0, z: 0, wide: 1, tall: 1 })
    if (accent) parts.push({ shape: shapeOf(pack, accent), x: x + right, y: up, z: 0, wide: 1, tall: 1 })
    x += wide
    before = sign
  }
  let left = Infinity, end = -Infinity, above = 1, below = 0
  for (const { shape: { at }, x: from, y } of parts) {
    for (let i = 0; i < at.length; i += 3) {
      left = Math.min(left, at[i] + from); end = Math.max(end, at[i] + from)
      above = Math.max(above, at[i + 1] + y); below = Math.max(below, -at[i + 1] - y)
    }
  }
  return parts.length ? { parts: parts.map((part) => ({ ...part, x: part.x - left })), ink: { wide: end - left, above, below } } : { parts, ink: { wide: 0, above, below } }
}

const NAMES = Object.keys(symbols)

/** L'insegna intera. L'origine è in basso, a metà del pannello, che guarda verso +z. Il nome può mancare: allora c'è solo il simbolo. */
export function buildSign(pack: Pack, text: string, symbol: number, kern: Kern): { readonly shape: Shape; readonly wide: number } {
  const { parts, ink } = lineUp(pack, text, kern), { wide, disc, name } = planSign(ink), front = PANEL.thick / 2 - SUNK
  const all: Part[] = [
    { shape: widened(shapeOf(pack, 'panel_small'), wide - (pack.notes.get('panel_small') as { wide: number }).wide), x: 0, y: 0, z: 0, wide: 1, tall: 1 },
    { shape: shapeOf(pack, 'disc'), ...disc, z: front, wide: 1, tall: 1 },
    { shape: shapeOf(pack, `symbol_${NAMES[symbol]}`), ...disc, z: front + DISC_OUT, wide: SYMBOL, tall: SYMBOL },
  ]
  if (name) for (const { shape, x, y } of parts) all.push({ shape, x: name.x + x * name.tall * name.narrow, y: name.y + y * name.tall, z: front, wide: name.tall * name.narrow, tall: name.tall })
  return { shape: fuse(all), wide }
}

/** Il pannello non si ingrandisce: si allontanano i suoi due capi, così gli angoli restano tondi. */
const widened = (shape: Shape, by: number): Shape => ({ ...shape, at: shape.at.map((value, i) => (i % 3 ? value : value + (Math.sign(value) * by) / 2)) })

/** Tanti pezzi in una forma sola. */
export function fuse(parts: readonly Part[]): Shape {
  const vertices = parts.reduce((sum, { shape }) => sum + shape.at.length / 3, 0), corners = parts.reduce((sum, { shape }) => sum + shape.index.length, 0)
  const all = { at: new Float32Array(vertices * 3), normals: new Int8Array(vertices * 4), data: new Uint8Array(vertices * 4), label: null, index: new Uint16Array(corners) }
  let first = 0, corner = 0
  for (const { shape: { at, normals, data, index }, x, y, z, wide, tall } of parts) {
    for (let from = 0, to = first; from < at.length / 3; from++, to++) {
      all.at.set([at[from * 3] * wide + x, at[from * 3 + 1] * tall + y, at[from * 3 + 2] * tall + z], to * 3)
      // una lettera più stretta ha i fianchi girati un po' di più verso i lati
      const across = normals[from * 4] / wide, up = normals[from * 4 + 1] / tall, out = normals[from * 4 + 2] / tall, one = 127 / Math.hypot(across, up, out)
      all.normals.set([Math.round(across * one), Math.round(up * one), Math.round(out * one)], to * 4)
    }
    all.data.set(data, first * 4)
    index.forEach((vertex, i) => { all.index[corner + i] = vertex + first })
    first += at.length / 3
    corner += index.length
  }
  return all
}

/** Dove sta un'insegna: il mezzo del suo bordo in basso, verso dove guarda, e quanto è grande rispetto a quella intera. */
export interface SignSpot { readonly x: number; readonly y: number; readonly z: number; readonly turn: number; readonly size: number }

/** L'insegna e tutte le sue copie, in una chiamata sola. Se `sign.glb` non è arrivato non c'è niente da vedere, e il gioco va avanti. */
export class ShopSign {
  readonly group = new Group()
  /** Quanto è larga, in metri. */
  wide = 0
  private readonly material: Material
  private readonly shadow: Material
  private written = ''
  private series: Series | null = null
  /** La riga dei suoi colori. */
  private colors: number | null = null
  /** La sua forma intera, e dove se ne vede una copia: per cliccarla e per farle il contorno. */
  shape: Shape | null = null
  spots: readonly SignSpot[] = []

  /** Prima serve il carattere del gioco (`loadFonts`): è lui a dire quanto si avvicinano due lettere. */
  constructor(private readonly pack: Pack | null, private readonly palette: Palette, wardrobe: Wardrobe, private readonly kern = kerning()) {
    this.material = wardrobe.opaque(SERIES)
    this.shadow = wardrobe.shadow(SERIES)
  }

  show(text: string, symbol: number, company: Company): void {
    const { pack, group, material, shadow } = this, written = `${symbol} ${text}`, colorIn = (zone: Zone): string => colorOf(zone, company)
    if (!pack) return
    this.colors ??= this.palette.add(pack.zones, colorIn)
    this.palette.paint(this.colors, pack.zones, colorIn)
    if (written === this.written) return
    const { shape, wide } = buildSign(pack, text, symbol, this.kern), form = { opaque: shape, glass: null }
    this.written = written
    this.wide = wide
    this.shape = shape
    this.series?.dispose()
    this.series = new Series(group, form, form, material, shadow)
    this.stand(this.spots)
  }

  /** Una copia per ognuno di questi posti. */
  stand(spots: readonly SignSpot[]): void {
    const { series, colors } = this
    this.spots = spots
    if (!series || colors === null) return
    series.clear()
    for (const { x, y, z, turn, size } of spots) if (size > 0) series.add({ x, y, z, turn, width: size, height: size, depth: size, colors, label: 0 })
    series.done()
    series.show(true)
  }

  dispose(): void { this.series?.dispose() }
}
