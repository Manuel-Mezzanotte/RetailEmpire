// La busta di carta di chi ha comprato (AS-90), finché in `people.glb` non c'è la sua (docs/tecnica/modelli.md, 8.2): una scatola aperta,
// un manico e, sui due lati larghi, un disco del colore del negozio. Sta nella mano sinistra, con il lato largo lungo la gamba.
import type { Box } from './shaper'
import { shapeOf } from './shaper'
import type { PeopleModel, Shape, Wear } from './model'
import { HANGS } from './people'

/** Il nome del pezzo fra quelli delle persone. */
export const BAG = 'bag'
/** Carta, colore del negozio, e la carta in ombra che si vede dentro. */
export const bagColors = (company: string): readonly string[] => ['#d3ad78', company, '#8f7048']
/** Le zone dopo la pelle e il viso: i tre colori di un pezzo. */
const PAPER = 2, COMPANY = 3, INSIDE = 4
/** Le misure di 8.2, in metri. La mano pende a 54 cm: più lunga toccherebbe terra. */
const WIDE = 0.32, DEEP = 0.17, HIGH = 0.3, HANDLE = 0.1, DISC = 0.095, SIDES = 14

/** Disegnata dritta sotto il palmo, com'è nella forma di partenza: il braccio la porta con sé, ma non la gira. */
export function plainBag({ bones, palms: [[x, y, z]] }: PeopleModel): { readonly near: Wear; readonly far: Wear } {
  const top = y - HANDLE
  const hung = withDiscs(shapeOf(([
    { at: [x, top - HIGH, z], size: [DEEP, HIGH, WIDE], zone: PAPER, foot: 0.75, skip: ['top'] },
    { at: [x, top - 0.04, z], size: [DEEP - 0.004, 0.01, WIDE - 0.004], zone: INSIDE, skip: ['bottom', 'left', 'right', 'front', 'back'] },
    { at: [x, top - 0.02, z - 0.055], size: [0.012, HANDLE + 0.01, 0.014], zone: PAPER },
    { at: [x, top - 0.02, z + 0.055], size: [0.012, HANDLE + 0.01, 0.014], zone: PAPER },
    { at: [x, y - 0.012, z], size: [0.012, 0.014, 0.124], zone: PAPER },
  ] satisfies Box[]).map((box) => ({ ...box, spare: HANGS }))), x, top - HIGH / 2, z)
  const count = hung.at.length / 3, hand = bones.indexOf('hand_l')
  const wear: Wear = { ...hung, bones: Uint8Array.from({ length: count * 4 }, (_, i) => [hand, hand, 255, 128][i % 4]), stout: new Int8Array(count * 4) }
  return { near: wear, far: wear }
}

/** Un disco su ognuno dei due lati larghi, staccato di 2 mm dalla carta. */
function withDiscs(shape: Shape, x: number, y: number, z: number): Shape {
  const at = [...shape.at], normals = [...shape.normals], data = [...shape.data], index = [...shape.index]
  for (const side of [1, -1]) {
    const first = at.length / 3
    for (let i = 0; i < SIDES; i++) {
      const angle = (i / SIDES) * 2 * Math.PI
      at.push(x + side * (DEEP / 2 + 0.002), y + Math.sin(angle) * DISC, z - side * Math.cos(angle) * DISC)
      normals.push(side * 127, 0, 0, 0)
      data.push(COMPANY, 0, 255, HANGS)
      if (i > 1) index.push(first, first + i - 1, first + i)
    }
  }
  return { ...shape, at: Float32Array.from(at), normals: Int8Array.from(normals), data: Uint8Array.from(data), index: Uint16Array.from(index) }
}
