// Forme fatte di scatole, scritte a mano con gli stessi numeri di quelle di Blender: servono dove un modello manca
// (docs/tecnica/negozio-3d.md, 4.1) e alle scatole di `src/stand-in/world`. Calcolo puro.
import type { Shape } from './model'

/** Le sei facce di una scatola: la direzione in cui guardano e le altre due, in modo che i triangoli girino dalla parte giusta. */
const FACES = [
  { name: 'right', out: [1, 0, 0], a: [0, 0, -1], b: [0, 1, 0] }, { name: 'left', out: [-1, 0, 0], a: [0, 0, 1], b: [0, 1, 0] },
  { name: 'top', out: [0, 1, 0], a: [1, 0, 0], b: [0, 0, -1] }, { name: 'bottom', out: [0, -1, 0], a: [1, 0, 0], b: [0, 0, 1] },
  { name: 'front', out: [0, 0, 1], a: [1, 0, 0], b: [0, 1, 0] }, { name: 'back', out: [0, 0, -1], a: [-1, 0, 0], b: [0, 1, 0] },
] as const
export type Side = (typeof FACES)[number]['name']

/** Una scatola: il centro della base, le misure, e di che zona è. */
export interface Box {
  readonly at: readonly [x: number, y: number, z: number]
  readonly size: readonly [width: number, height: number, depth: number]
  readonly zone: number
  /** La parte mobile a cui appartiene; 0 è ferma. */
  readonly part?: number
  /** Quanta luce del cielo le arriva, da 0 a 1; `foot` è quella in basso. */
  readonly shade?: number
  readonly foot?: number
  /** Le facce che non si vedono mai. */
  readonly skip?: readonly Side[]
  /** Le facce su cui va l'etichetta intera. */
  readonly label?: readonly Side[]
  /** Il quarto numero del vertice (modelli.md, 3.4). */
  readonly spare?: number
  /** Di quanti radianti pende in avanti, attorno al centro della sua base. */
  readonly lean?: number
}

export function shapeOf(boxes: readonly Box[]): Shape {
  const at: number[] = [], normals: number[] = [], data: number[] = [], label: number[] = [], index: number[] = []
  let labels = false
  for (const { at: [x, y, z], size: [width, height, depth], zone, part = 0, shade = 1, foot = shade, skip = [], label: written = [], spare = 0, lean = 0 } of boxes) {
    const half = [width / 2, height / 2, depth / 2], cos = Math.cos(lean), sin = Math.sin(lean)
    for (const { name, out, a, b } of FACES) {
      if (skip.includes(name)) continue
      const first = at.length / 3
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const corner = [0, 1, 2].map((k) => (out[k] + a[k] * u + b[k] * v) * half[k])
        const high = half[1] + corner[1]
        at.push(x + corner[0], y + high * cos - corner[2] * sin, z + corner[2] * cos + high * sin)
        normals.push(out[0] * 127, (out[1] * cos - out[2] * sin) * 127, (out[2] * cos + out[1] * sin) * 127, 0)
        data.push(zone, part, Math.round((corner[1] < 0 ? foot : shade) * 255), spare)
        // come nei .glb, l'origine dell'etichetta è in alto a sinistra
        label.push((u + 1) / 2, (1 - v) / 2)
      }
      labels ||= written.includes(name)
      index.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
  }
  return {
    at: Float32Array.from(at), normals: Int8Array.from(normals), data: Uint8Array.from(data), label: labels ? Float32Array.from(label) : null, index: Uint16Array.from(index),
  }
}

/** I segmenti accesi di ogni cifra, come su una sveglia: in alto, in alto a destra, in basso a destra, in basso, a sinistra due, in mezzo. */
const DIGITS = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000', '1111111', '1111011']
/** Un numero in rilievo, steso su un piano alto `y`: largo in tutto `width`, da leggere da sud. */
export function digitBoxes(text: string, y: number, width: number, zone: number): Box[] {
  const each = width / text.length, wide = each * 0.62, high = wide * 1.7, thick = wide * 0.2, boxes: Box[] = []
  const bar = (x: number, z: number, w: number, d: number): void => { boxes.push({ at: [x, y, z], size: [w, 0.012, d], zone, skip: ['bottom'] }) }
  ;[...text].forEach((digit, i) => {
    const lit = DIGITS[Number(digit)] as string | undefined
    if (!lit) return
    const x = (i + 0.5) * each - width / 2, left = x - wide / 2, right = x + wide / 2
    const places: readonly (readonly [number, number, number, number])[] = [
      [x, -high / 2, wide, thick], [right, -high / 4, thick, high / 2], [right, high / 4, thick, high / 2],
      [x, high / 2, wide, thick], [left, high / 4, thick, high / 2], [left, -high / 4, thick, high / 2], [x, 0, wide, thick],
    ]
    places.forEach((place, k) => { if (lit[k] === '1') bar(...place) })
  })
  return boxes
}
