// Le forme di riserva: ciò che si vede quando un modello manca (docs/tecnica/negozio-3d.md, 4.1). Arredi grigi con il codice, confezioni
// e colli come scatole con la loro etichetta, muri lisci. Il gioco non si ferma, e si capisce lo stesso che cosa c'è.
import { getFurniture, getGoods, getShape, measuresOf } from '../catalog'
import type { CatalogId } from '../shared/basics'
import type { Zone } from '../shared/models'
import type { Form, Model, Pack } from './model'
import { LABEL } from './palette'
import type { Box, Side } from './shaper'
import { digitBoxes, shapeOf } from './shaper'

const zone = (name: string, start: string, rough = 0.8): Zone => ({ name, start, rough, metal: 0, glow: 0 })
const one = (boxes: readonly Box[]): Form => ({ opaque: shapeOf(boxes), glass: null })
const model = (zones: readonly Zone[], form: Form, stacks = false): Model => ({ zones, near: form, far: form, boards: [], prices: [], panels: [], doors: [], takes: [], stacks })

/** Un arredo: grande quanto l'ingombro, con il codice scritto sopra. Si legge anche da lontano, quindi la forma è una sola. */
export function plainFurniture(id: CatalogId): Model {
  const { code, width, depth, height } = getFurniture(id), deep = Math.max(depth, 0.2), high = Math.max(height, 10) / 1000
  return model([zone('missing', '#9aa2a6'), zone('code', '#2b3437')], one([
    { at: [0, 0, 0], size: [width - 0.04, high, deep - 0.04], zone: 0, foot: 0.7, skip: ['bottom'] }, ...digitBoxes(code, high, Math.min(width, deep) * 0.8, 1),
  ]))
}

/** Le tre scatole dei colli, in metri: larghezza, altezza, profondità. */
const CRATES: Readonly<Record<string, readonly [number, number, number]>> = { 'crate-small': [0.32, 0.22, 0.24], 'crate-medium': [0.4, 0.28, 0.3], 'crate-large': [0.48, 0.36, 0.38] }
const CARDBOARD = '#c99a62', TAPE = '#b98a54'

/** Una confezione o un collo. `key`: come in index.json, `shapes/shape-bottle`; con il nome di un prodotto in fondo, `shapes/shape-cabinet--nightstands`, è grande come lui. */
export function plainShape(key: string): Model {
  const id = key.replace('shapes/', '')
  // la scatola di un arredo da montare: di cartone e senza scritte
  if (id === 'parcel') return model([zone('body', CARDBOARD)], one([{ at: [0, 0, 0], size: [0.9, 0.8, 0.9], zone: 0, foot: 0.75 }]))
  if (Object.hasOwn(CRATES, id)) {
    const [width, height, depth] = CRATES[id]
    return model([zone('box', CARDBOARD), zone('tape', TAPE), zone(LABEL, 'main')], one([
      { at: [0, 0, 0], size: [width, height, depth], zone: 0, foot: 0.75 },
      { at: [0, height, 0], size: [width, 0.004, 0.05], zone: 1, skip: ['bottom'] },
      ...[1, -1].map((side): Box => ({
        at: [0, height * 0.16, (side * depth) / 2], size: [width * 0.7, height * 0.68, 0.006], zone: 2, label: [side > 0 ? 'front' : 'back'], skip: [side > 0 ? 'back' : 'front', 'left', 'right', 'top', 'bottom'],
      })),
    ]))
  }
  const [shape, product] = id.split('--') as [string, string?], measures = product ? measuresOf(getGoods(product)) : getShape(shape).measures
  const [width, depth, height] = measures.map((size) => size / 1000), zones = [zone('body', 'main', 0.45), zone('cap', 'second', 0.45), zone(LABEL, 'main', 0.45)]
  // ciò che è alto e stretto ha un collo con il tappo; il resto è una scatola
  const neck = height > width * 2 ? height * 0.24 : 0
  return model(zones, one([
    { at: [0, 0, 0], size: [width, height - neck, depth], zone: 2, label: ['front', 'back', 'left', 'right'], foot: 0.85 },
    ...(neck ? [{ at: [0, height - neck, 0], size: [width * 0.45, neck, depth * 0.45], zone: 1 }] satisfies Box[] : []),
  ]), !neck)
}

/** Quanto sono spessi i muri verso fuori e quelli fra due stanze, quanto sono alti, e dove stanno la fascia e il filo (CO-05; modelli.md, 2). */
export const WALL = { thick: 0.16, inner: 0.08, high: 3.2, band: 0.6, trim: 2.92 }
/** Il telaio di porte e vetrate, fra le zone dell'edificio; la zona dopo è il vetro. */
const FRAME = 6
/** I pezzi dell'edificio, lisci. Il fronte guarda fuori. */
export function plainBuilding(): Pack {
  const { high, band, trim } = WALL, skin = 0.008
  /** Muri, pilastrino, porte e vetrate di uno spessore. */
  const kit = (thick: number): { wall(from: number, to: number, width?: number): Box[]; readonly corner: Box[]; opening(width: number, top: number): Form; pane(from: number, to: number, width: number): Form } => {
    const half = thick / 2
    // le zone della faccia davanti, che guarda fuori, sono le prime tre; le tre dopo sono quelle dietro. Le teste non si vedono mai: ci sta
    // contro un altro pezzo, un telaio o un pilastrino
    const wall = (from: number, to: number, width = 1): Box[] => [1, -1].flatMap((side): Box[] => {
      const at = (side * thick) / 4, face = side * (half + skin / 2), first = side > 0 ? 0 : 3, hidden: Side[] = ['left', 'right', 'bottom', side > 0 ? 'back' : 'front']
      const coats: Box[] = [{ at: [0, from, at], size: [width, to - from, half], zone: first, foot: from ? 1 : 0.8, skip: hidden }]
      if (from < band) coats.push({ at: [0, from, face], size: [width, band - from, skin], zone: first + 1, foot: 0.8, skip: hidden })
      if (to > trim) coats.push({ at: [0, trim, face], size: [width, 0.05, skin], zone: first + 2, skip: hidden })
      return coats
    })
    // un pilastrino: le tre zone di fuori sulle facce davanti e dietro, le tre di dentro sui fianchi
    const corner = [0, 3].flatMap((first): Box[] => ([[0, high, 0], [0, band - 0.002, skin], [trim, 0.048, skin]] as const).map(([from, tall, out], i): Box => ({
      at: [0, from, 0], size: [thick + out * 2, tall, thick + out * 2], zone: first + i, foot: from ? 1 : 0.8, skip: first ? ['front', 'back', 'top', 'bottom'] : ['left', 'right', 'bottom'],
    })))
    const post = (x: number, top: number): Box => ({ at: [x, 0, 0], size: [0.07, top, thick + 0.02], zone: FRAME })
    return {
      wall, corner,
      opening: (width, top) => ({
        opaque: shapeOf([...wall(top, high, width), post(0.035 - width / 2, top), post(width / 2 - 0.035, top), { at: [0, top - 0.07, 0], size: [width, 0.07, thick + 0.02], zone: FRAME }]),
        glass: null,
      }),
      pane: (from, to, width) => ({
        opaque: shapeOf([
          ...wall(0, from, width), ...wall(to, high, width), { at: [0, from, 0], size: [width, 0.05, thick + 0.02], zone: FRAME, spare: 255 }, { at: [0, to - 0.05, 0], size: [width, 0.05, thick + 0.02], zone: FRAME },
          post(0.035 - width / 2, to), post(width / 2 - 0.035, to),
        ]),
        glass: shapeOf([{ at: [0, from + 0.05, 0], size: [width - 0.1, to - from - 0.1, 0.02], zone: FRAME + 1, skip: ['top', 'bottom', 'left', 'right', 'back'] }]),
      }),
    }
  }
  const outer = kit(WALL.thick), inner = kit(WALL.inner), piece = (form: Form): { near: Form; far: Form } => ({ near: form, far: form })
  return {
    zones: [
      zone('out_wall', 'outside', 0.9), zone('out_band', 'band', 0.7), zone('out_trim', 'trim', 0.7), zone('in_wall', 'wall', 0.9), zone('in_band', 'band', 0.7), zone('in_trim', 'trim', 0.7),
      zone('frame', 'frame', 0.5), zone('glass', '#cfe6ee', 0.1),
    ],
    pieces: new Map([
      ['wall', piece(one(outer.wall(0, high)))], ['wall-corner', piece(one(outer.corner))], ['door', piece(outer.opening(2, 2.4))],
      ['window', piece(outer.pane(0.3, 2.6, 1))], ['wall-with-window', piece(outer.pane(1, 2.4, 1))], ['wall-with-large-window', piece(outer.pane(0.6, 2.4, 2))],
      ['partition', piece(one(inner.wall(0, high)))], ['partition-corner', piece(one(inner.corner))], ['interior-door', piece(inner.opening(1, 2.1))],
    ]),
    notes: new Map(),
  }
}
