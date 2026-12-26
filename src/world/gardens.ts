// Che cosa c'è intorno all'isolato, e dove (docs/progetto/9-aspetto.md, AS-68): di fronte, oltre la strada, qualche casa con il giardino e un
// praticello con gli alberi in fiore; sugli altri lati, più in là dei terreni, un bosco rado; sui terreni da comprare qualche albero qua e là.
// È uguale in ogni partita. Calcolo puro.
import { COLUMNS, ROWS } from '../shared/basics'
import type { Area } from './grid'

/** La strada comincia dove finisce il marciapiede pubblico: è larga così, e continua di tanto oltre i due capi dell'isolato (CO-10). */
export const STREET = 9, BEYOND = 20
/** Dall'altra parte c'è un marciapiede largo come il nostro; subito dopo cominciano i giardini. In metri, come tutto il resto. */
export const ACROSS = ROWS + STREET, GARDENS = ACROSS + 2

/** Un pezzo di `outdoor.glb`. */
export type Piece = 'tree_round' | 'tree_tall' | 'tree_pine' | 'bush' | 'hedge' | 'house_low' | 'house_tall'
/** Una cosa e il suo posto: il mezzo della sua base. `long`: quanto è lunga una siepe. `flipped`: com'è allo specchio. */
export interface Outside {
  readonly piece: Piece; readonly look: Look
  readonly x: number; readonly z: number; readonly turn: number; readonly size: number; readonly long: number; readonly flipped: boolean
}
/** Una striscia lastricata in un giardino, a caselle intere. */
export interface Paving { readonly x: number; readonly z: number; readonly width: number; readonly depth: number }

/**
 * I colori di ogni cosa, tutti spenti: devono restare indietro rispetto al negozio. Le case si vedono dal lato senza sole, quindi le pareti sono
 * più chiare di come le si vuole vedere. Le zone che non ci sono tengono il colore del modello.
 */
export const LOOKS = {
  linden: { leaves: '#88a578' }, maple: { leaves: '#7c9a71' }, birch: { leaves: '#9caf80' }, plum: { leaves: '#a58a83' },
  cherry: { leaves: '#dcc0c0' }, fir: { leaves: '#6d8a78' }, hedge: { leaves: '#75916a' }, shrub: { leaves: '#87a074' },
  cream: { walls: '#f6eddc', roof: '#ad8a7f', door: '#9db0a6' },
  sage: { walls: '#e6ede1', roof: '#979fa4', door: '#bda78f' },
  rose: { walls: '#f4e0d3', roof: '#a08e85', door: '#a9b9c3' },
  sky: { walls: '#e4ecf1', roof: '#aa8a7e', door: '#c7bb9f' },
} as const satisfies Readonly<Record<string, Readonly<Record<string, string>>>>
export type Look = keyof typeof LOOKS

const thing = (piece: Piece, look: Look, x: number, z: number, size = 1, turn = 0): Outside => ({ piece, look, x, z, turn, size, long: 0, flipped: false })
/** Una siepe da un capo all'altro: dritta, lungo la strada o lungo il fianco di un giardino. */
const hedge = (x1: number, z1: number, x2: number, z2: number): Outside =>
  ({ ...thing('hedge', 'hedge', (x1 + x2) / 2, (z1 + z2) / 2, 1, x1 === x2 ? Math.PI / 2 : 0), long: Math.hypot(x2 - x1, z2 - z1) })

/** Un giardino comincia da `x` ed è largo venti metri. `door`: la casella del vialetto, contata da lì. */
interface Plot { readonly x: number; readonly kind: 'house_low' | 'house_tall'; readonly look: Look; readonly door: number; readonly flipped: boolean }
const PLOT = 20
const PLOTS: readonly Plot[] = [
  { x: -20, kind: 'house_low', look: 'sky', door: 11, flipped: false }, { x: 0, kind: 'house_tall', look: 'sage', door: 11, flipped: false },
  { x: 20, kind: 'house_low', look: 'rose', door: 9, flipped: true }, { x: 40, kind: 'house_tall', look: 'cream', door: 11, flipped: false },
  // da 60 a 80 metri c'è il praticello
  { x: 80, kind: 'house_low', look: 'sage', door: 10, flipped: false }, { x: 100, kind: 'house_tall', look: 'rose', door: 7, flipped: true },
  { x: 120, kind: 'house_low', look: 'cream', door: 10, flipped: true },
]
/**
 * Nei modelli, quanto la porta è a destra del mezzo della casa, e quanto la facciata sta davanti; nella casa a due piani l'autorimessa è larga tre
 * caselle, e comincia due caselle dopo la porta (art/outdoor.py).
 */
const HOUSE = { house_low: { door: 0.55, front: 3.7 }, house_tall: { door: -0.45, front: 4.2 } }
/** Quanto è profondo un giardino davanti alla casa, e quanto in tutto. */
const FRONT = 4.6, DEEP = 14
/** La siepe sta mezzo metro dentro, e lascia libero un palmo di qua e di là da ogni passaggio. */
const INSIDE = 0.5, PALM = 0.35

function plot({ x, kind, look, door, flipped }: Plot): { things: Outside[]; paving: Paving[] } {
  const { door: aside, front } = HOUSE[kind], way = x + door, line = GARDENS + INSIDE, walls = GARDENS + FRONT
  // la casa guarda la strada, che è a nord: la sua destra è a ovest
  const middle = way + 0.5 + (flipped ? -aside : aside)
  const paving: Paving[] = [{ x: way, z: GARDENS, width: 1, depth: 4 }]
  if (kind === 'house_tall') paving.push({ x: flipped ? way + 3 : way - 5, z: GARDENS, width: 3, depth: 6 })
  const things: Outside[] = [{ ...thing(kind, look, middle, walls + front, 1, Math.PI), flipped }, hedge(x + PLOT, line + 0.5, x + PLOT, GARDENS + DEEP)]
  let from = x + INSIDE
  for (const gap of [...paving].sort((a, b) => a.x - b.x)) {
    if (gap.x - PALM - from > 1) things.push(hedge(from, line, gap.x - PALM, line))
    from = gap.x + gap.width + PALM
  }
  things.push(hedge(from, line, x + PLOT - INSIDE, line))
  // due cespugli accanto ai gradini, e uno all'angolo della casa più lontano dalla rimessa
  const corner = (flipped ? -1 : 1) * (kind === 'house_low' ? -1 : 1)
  things.push(thing('bush', 'shrub', way - 1.05, walls - 0.75, 0.85), thing('bush', 'shrub', way + 2.05, walls - 0.75, 0.75, 1.3), thing('bush', 'shrub', middle + corner * 5.6, walls + 0.3, 1.1, 2.2))
  return { things, paving }
}

/** Gli alberi del marciapiede di fronte, ognuno nel suo riquadro di terra: lontani dai vialetti e dalle rimesse. */
const STREET_TREES = [-14.5, -1.5, 7.5, 17.5, 26.5, 38.5, 57.5, 66.5, 77.5, 87.5, 98.5, 104.5, 117.5, 126.5, 137.5]

/** Un numero fra 0 e 1 che sembra a caso, ma per gli stessi due numeri è sempre lo stesso. */
function chance(a: number, b: number): number {
  let mixed = Math.imul(a + 1013, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b)
  mixed = Math.imul(mixed ^ (mixed >>> 15), 0x2c1b3c6d)
  return ((mixed ^ (mixed >>> 12)) >>> 0) / 2 ** 32
}
/** Le file del bosco: quanto distano fra loro, quanto distano due alberi, e di quanto ognuno si sposta dalla sua fila. */
const LINES = [5.5, 13.5, 22], EACH = 8.5, ASTRAY = 2.2
const KINDS: readonly (readonly [Piece, Look])[] = [['tree_round', 'linden'], ['tree_round', 'maple'], ['tree_tall', 'birch'], ['tree_pine', 'fir'], ['tree_round', 'birch'], ['tree_tall', 'maple']]
/** Un lato del bosco: `from` e `to` lungo il lato, `at` il punto della fila lontana così. Un albero su cinque manca. */
function wood(side: number, from: number, to: number, at: (along: number, out: number) => { x: number; z: number }): Outside[] {
  return LINES.flatMap((out, line) => Array.from({ length: Math.floor((to - from) / EACH) + 1 }, (_, i) => {
    const seed = side * 1000 + line * 100 + i, [piece, look] = KINDS[Math.floor(chance(seed, 1) * KINDS.length)]
    const { x, z } = at(from + (i + (line % 2) / 2) * EACH + (chance(seed, 2) - 0.5) * 2 * ASTRAY, out + (chance(seed, 3) - 0.5) * 2 * ASTRAY)
    return chance(seed, 4) < 0.2 ? [] : [thing(piece, look, x, z, 0.85 + chance(seed, 5) * 0.45, chance(seed, 6) * Math.PI * 2)]
  }).flat())
}

/** Sul prato dei terreni da comprare: un posto ogni tanti metri, di quanto al massimo si sposta da lì, e quanto resta lontano dai bordi. */
const SPARSE = 11, LOOSE = 8, EDGE = 5
/** Fin dove arriva una chioma, in metri. */
const CROWN = 2.6
/** Quanto stanno lontani dal lotto, almeno: girando la vista la chioma di un albero lo coprirebbe, un cespuglio è basso e non copre niente. */
const APART = { tree: 6, bush: 2 }
/** Quanto due terreni, o una cosa e un terreno, sono lontani, in metri. */
const gap = (a: Area, b: Area): number => Math.hypot(Math.max(0, b.minX - a.maxX, a.minX - b.maxX), Math.max(0, b.minZ - a.maxZ, a.minZ - b.maxZ))
/** Sta su un terreno dell'isolato? */
const onBlock = ({ x, z }: Outside): boolean => x > 0 && x < COLUMNS && z > 0 && z < ROWS
/** Se ne va, quando si compra questo terreno? Ci sta sopra, o ne è troppo vicino (CO-126). `box`: ciò che occupa. Il bosco e i giardini restano sempre. */
export const goesWith = (land: Area, thing: Outside, box: Area): boolean => onBlock(thing) && gap(box, land) < APART[thing.piece === 'bush' ? 'bush' : 'tree']

/** I più vicini al negozio sono messi a mano: sono i primi che si vedono, dietro e di fianco, appena si sposta o si gira la vista. */
const CLOSEST: readonly Outside[] = [
  thing('tree_round', 'linden', 48.6, 56.4, 0.86, 0.5), thing('bush', 'shrub', 51.6, 57.8, 0.95, 1), thing('tree_tall', 'birch', 54.4, 54.4, 0.84, 2),
  thing('tree_pine', 'fir', 65.8, 55.6, 0.82, 0.2), thing('tree_round', 'maple', 70.8, 56.8, 0.80, 3), thing('bush', 'shrub', 73.8, 58.4, 1.05, 2.4),
  // subito dietro il negozio, bassi: sono la prima cosa che si vede aprendo il gioco
  thing('bush', 'shrub', 45.3, 62.3, 1.1, 2.6), thing('bush', 'shrub', 47.0, 63.2, 0.68, 0.8), thing('bush', 'shrub', 61.9, 62.1, 0.85, 3.4),
  thing('bush', 'shrub', 69.4, 62.6, 1, 1.7), thing('bush', 'shrub', 71.2, 63.2, 0.7, 5),
  thing('tree_round', 'birch', 81.8, 64.6, 0.84, 4), thing('bush', 'shrub', 80.4, 68.2, 0.9, 0.4), thing('tree_tall', 'maple', 38.2, 64.8, 0.86, 1), thing('bush', 'shrub', 39.8, 68.4, 1, 2),
]
/** Quelli che gli altri devono lasciare liberi: i terreni accanto al lotto, e la striscia subito dietro. */
const TAKEN: Area = { minX: 36, maxX: 84, minZ: 52, maxZ: 84 }

/** Qualche albero, da solo o con un cespuglio accanto: quasi metà dei posti resta prato. */
function meadow(): Outside[] {
  const list = [...CLOSEST]
  for (let z = EDGE, row = 0; z < ROWS - EDGE; z += SPARSE, row++) for (let x = EDGE, col = 0; x < COLUMNS - EDGE; x += SPARSE, col++) {
    const seed = 5000 + row * 100 + col, turn = chance(seed, 6) * Math.PI * 2, [piece, look] = KINDS[Math.floor(chance(seed, 1) * KINDS.length)]
    const at = { x: x + chance(seed, 2) * LOOSE, z: z + chance(seed, 3) * LOOSE }
    const here = { minX: at.x - CROWN, maxX: at.x + CROWN, minZ: at.z - CROWN, maxZ: at.z + CROWN }
    if (chance(seed, 4) < 0.45 || gap(here, TAKEN) <= 0) continue
    list.push(thing(piece, look, at.x, at.z, 0.7 + chance(seed, 5) * 0.4, turn))
    // il cespuglio sta dalla parte opposta al negozio
    const away = Math.sign(at.x - 60) || 1
    if (chance(seed, 7) < 0.4) list.push(thing('bush', 'shrub', at.x + away * (1.6 + chance(seed, 8)), at.z - 1 + 2 * chance(seed, 9), 0.8 + chance(seed, 10) * 0.4, turn))
  }
  return list
}

/** Tutto ciò che sta intorno, e ciò che nei giardini è lastricato. */
export function around(): { readonly things: readonly Outside[]; readonly paving: readonly Paving[]; readonly pits: readonly { readonly x: number; readonly z: number }[] } {
  const plots = PLOTS.map(plot), behind = GARDENS + DEEP
  return {
    things: [
      ...plots.flatMap(({ things }) => things),
      hedge(PLOTS[0].x, GARDENS + 1, PLOTS[0].x, behind), hedge(80, GARDENS + 1, 80, behind),
      ...STREET_TREES.map((x, i) => thing('tree_round', 'linden', x, ACROSS + 1.5, 0.80 + (i % 3) * 0.05, i * 2.1)),
      // il praticello di fronte al passaggio del camion: ciliegi in fiore, e un tiglio grande in fondo
      thing('tree_round', 'cherry', 64.4, 101.2, 0.78, 0.4), thing('tree_round', 'cherry', 70.2, 104.6, 0.92, 2), thing('tree_round', 'cherry', 75.6, 101.4, 0.70, 4.1),
      thing('tree_round', 'maple', 66.4, 108.8, 1.15, 1), thing('tree_tall', 'birch', 73.8, 109.4, 0.95), thing('bush', 'shrub', 67.8, 100.4, 1.1), thing('bush', 'shrub', 72.6, 101.0, 0.9, 1),
      // un albero o due per giardino, dove non coprono la facciata
      thing('tree_pine', 'fir', -17.0, 101.6, 0.85), thing('tree_round', 'plum', 3.4, 100.6, 0.62), thing('tree_tall', 'birch', 17.6, 103.4, 0.80),
      thing('tree_round', 'plum', 22.8, 101.0, 0.66, 1), thing('tree_pine', 'fir', 37.4, 102.2, 0.90, 0.7), thing('tree_round', 'birch', 57.0, 102.2, 0.76, 3),
      thing('tree_round', 'cherry', 83.2, 100.8, 0.66, 2.6), thing('tree_tall', 'maple', 97.6, 102.8, 0.78), thing('tree_pine', 'fir', 102.4, 101.8, 0.80, 0.3),
      thing('tree_round', 'plum', 116.8, 101.4, 0.70, 5), thing('tree_round', 'linden', 123.4, 101.8, 0.80, 0.9), thing('tree_tall', 'birch', 137.2, 103.0, 0.80),
      ...wood(1, -30, COLUMNS + 30, (along, out) => ({ x: along, z: behind + out - 3 })), ...wood(2, -28, COLUMNS + 28, (along, out) => ({ x: along, z: -out })),
      ...wood(3, 3, 78, (along, out) => ({ x: -out, z: along })), ...wood(4, 3, 78, (along, out) => ({ x: COLUMNS + out, z: along })), ...meadow(),
    ],
    paving: plots.flatMap(({ paving }) => paving),
    pits: STREET_TREES.map((x) => ({ x: Math.floor(x), z: ACROSS + 1 })),
  }
}
