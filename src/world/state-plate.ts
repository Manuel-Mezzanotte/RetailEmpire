// La targhetta luminosa sotto l'insegna (docs/progetto/9-aspetto.md, AS-49; docs/tecnica/negozio-3d.md, 4.3): dice se il negozio è aperto,
// in chiusura o chiuso. La cornice e le lettere sono solide, prese da `sign.glb` come quelle dell'insegna, e fuse in una forma sola.
import { Group } from 'three'
import type { Material } from 'three'
import type { Zone } from '../shared/models'
import type { Language } from '../text'
import { bars } from '../text'
import { inkOn } from './labels'
import type { Wardrobe } from './materials'
import type { Pack, Shape } from './model'
import type { Palette } from './palette'
import { SERIES, Series } from './series'
import type { ShopCopy } from './shop-copy'
import type { Kern, Part, SignSpot } from './shop-sign'
import { SUNK, fuse, kerning, lineUp, shapeOf } from './shop-sign'

type State = ShopCopy['state']

/**
 * Quanto è grande sulla facciata, in metri: una volta e mezzo il modello, così dalla distanza normale si legge. In spessore resta com'è, e
 * non esce davanti all'insegna.
 */
export const PLATE = { wide: 1.6, high: 0.352, thick: 0.06 }
/** Le maiuscole nel modello, largo un metro: sopra e sotto la più alta delle parole resta mezzo centimetro di fondo. */
const TALL = 0.115
/** Il fondo e quanto fa luce da solo. Aperto è verde, in chiusura ambra come «attenzione» (AS-29); chiuso è spento. La parola lo dice comunque (AS-30). */
const LIGHTS: Readonly<Record<State, { readonly color: string; readonly glow: number }>> = {
  open: { color: '#8fe3b5', glow: 0.5 }, closing: { color: '#ffc24d', glow: 0.5 }, closed: { color: '#466569', glow: 0 },
}

/** La targhetta con la sua parola, grande come nel modello. L'origine è nel suo mezzo; guarda verso +z. */
export function buildPlate(pack: Pack, word: string, kern: Kern): Shape {
  const { parts, ink } = lineUp(pack, word, kern), { z, size: [room] } = pack.notes.get('text_1') as unknown as { readonly z: number; readonly size: readonly [number, number] }
  // in mezzo sta tutta la parola, anche con la coda di una «p»
  const wide = Math.min(TALL, room / ink.wide), middle = (ink.above - ink.below) / 2, plate: Part = { shape: shapeOf(pack, 'badge'), x: 0, y: 0, z: 0, wide: 1, tall: 1 }
  return fuse([plate, ...parts.map(({ shape, x, y }) => ({ shape, x: (x - ink.wide / 2) * wide, y: (y - middle) * TALL, z: z - SUNK, wide, tall: TALL }))])
}

export class StatePlate {
  readonly group = new Group()
  private readonly material: Material
  private series: Series | null = null
  private colors: number | null = null
  private written = ''
  private spots: readonly SignSpot[] = []

  /** Se `sign.glb` non è arrivato non c'è niente da vedere. */
  constructor(private readonly pack: Pack | null, private readonly palette: Palette, wardrobe: Wardrobe, private readonly kern = kerning()) { this.material = wardrobe.opaque(SERIES) }

  /** Che cosa dice, nella lingua di chi gioca. */
  say(state: State, language: Language): void {
    const { pack, palette } = this, { color, glow } = LIGHTS[state], word = bars[language].top.words[state], written = `${state} ${word}`
    if (!pack || written === this.written) return
    const zones = pack.zones.map((zone) => (zone.name === 'state' ? { ...zone, glow } : zone)), colorIn = ({ name, start }: Zone): string => (name === 'state' ? color : name === 'letters' ? inkOn(color) : name === 'badge' ? start : '#ffffff')
    if (this.colors === null) this.colors = palette.add(zones, colorIn)
    else palette.addAt(this.colors, zones, colorIn)
    const shape = buildPlate(pack, word, this.kern), form = { opaque: shape, glass: null }
    this.written = written
    this.series?.dispose()
    this.series = new Series(this.group, form, form, this.material, null)
    this.stand(this.spots)
  }

  /** Una copia per ognuno di questi posti: il suo mezzo, verso dove guarda, e quanto è grande rispetto a quella intera. */
  stand(spots: readonly SignSpot[]): void {
    const { series, colors } = this
    this.spots = spots
    if (!series || colors === null) return
    series.clear()
    for (const { x, y, z, turn, size } of spots) if (size > 0) series.add({ x, y, z, turn, width: PLATE.wide * size, height: PLATE.wide * size, depth: size, colors, label: 0 })
    series.done()
    series.show(true)
  }

  dispose(): void { this.series?.dispose() }
}
