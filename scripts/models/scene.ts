// La scena di `npm run models:show`, nel formato che spiega art/preview.py: i quattro lati di un modello in fila e, in un'altra fila,
// com'è giocando, con le ante aperte e con la forma da lontano accanto.
import type { ModelIndex } from '../../src/shared/models'
import { bounds, type Model } from './glb'

/** Quanti punti dello schermo occupa un metro visto da un metro: la telecamera ha 30 gradi, su uno schermo alto 2160 punti. */
const POINTS = 1080 / Math.tan(Math.PI / 12)
/** L'immagine dei quattro lati è larga così, che il modello sia una bottiglia o una gondola. */
export const WIDE = 2000
/** Ogni copia si vede di tre quarti: davanti e un po' di lato. */
const TURNED = 25
/** Chi si vede quando si chiedono le persone: il proprietario, fermo, con questi colori. */
const OWNER = { clip: 'idle', skin: '#eec5a3', hair: '#5a3a26', face: ['owner', 'calm'] }
const COLORS: Readonly<Record<string, readonly string[]>> = {
  hair: ['#6f4a30'], top: ['#2f4a75', '#22385b', '#f4f5f2'], pants: ['#5b7fa8', '#8fb0d0'], shoes: ['#f4f5f2', '#cfd6d8', '#f4f5f2'],
  hat: ['#2f6fa8', '#1f4f7d', '#f4e3bd'], glasses: ['#3a3f45'], bag: ['#d3ad78', '#008577', '#8f7048'], wrench: ['#c6ced3', '#ff9433'],
}
/** I pezzi del proprietario, come nel guardaroba. Cappello, occhiali, busta e chiave si vedono solo a chiederli. */
export const OWN: readonly string[] = ['body', 'hair_quiff', 'top_hoodie', 'pants_jeans', 'shoes_low']

interface Copy { readonly turn: number; readonly [word: string]: unknown }
export interface Placed extends Copy { readonly at: readonly [x: number, y: number] }
export interface View { readonly name: string; readonly target: readonly number[]; readonly distance: number; readonly size: readonly number[]; readonly [word: string]: unknown }
export interface Scene { readonly things: readonly Placed[]; readonly people: readonly Placed[]; readonly walls: readonly Placed[]; readonly views: readonly View[] }

/**
 * Che cosa si può chiedere: `furniture 017`, `people` e, dell'edificio, un pezzo alla volta: `building door`. Anche l'insegna, l'esterno e i
 * veicoli avranno più pezzi in un file: si aggiungono qui quando art/preview.py li sa mettere in scena.
 */
export const choices = ({ files }: ModelIndex): string[] => Object.entries(files).flatMap(([file, { points }]) =>
  file === 'building' ? points.filter((name) => name.endsWith('_near')).map((name) => `building ${name.replace('_near', '')}`)
    : file === 'people' || file.includes('/') ? [file.replace('/', ' ')] : [])
/** Basta l'ultima parola: `017`, `door`. Prima ci può stare qualunque cosa, anche la famiglia, come in `npm run models`. */
export const chosen = (index: ModelIndex, words: readonly string[]): string | undefined =>
  choices(index).find((choice) => words.includes(choice.split(' ').at(-1) as string))

/** I vestiti addosso: quelli del proprietario, e i pezzi chiesti per nome al posto dei suoi. */
function outfit(pieces: readonly string[], words: readonly string[]): Record<string, readonly string[]> {
  const place = (piece: string) => piece.split('_')[0], asked = pieces.filter((piece) => words.includes(piece))
  const worn = [...OWN.filter((own) => !asked.some((piece) => place(piece) === place(own))), ...asked]
  return Object.fromEntries(worn.map((piece) => [piece, COLORS[place(piece)] ?? []]))
}

export function sceneOf(choice: string, model: Model, words: readonly string[] = []): Scene {
  const [folder, one] = choice.split(' '), file = `public/models/${choice.replace(' ', '/')}.glb`
  const near = [...model.shapes.keys()].filter((name) => (folder === 'building' ? name === `${one}_near` : name.endsWith('near')))
  const [list, what] = folder === 'people' ? ['people', { file, ...OWNER, wear: outfit(near.map((name) => name.replace('_near', '')), words) }] as const
    : folder === 'building' ? ['walls', { piece: one }] as const : ['things', { file }] as const

  // quanto arriva lontano dal suo centro, di lato e in profondità, e quanto è alto
  const [side, high, deep] = [0, 1, 2].map((axis) => Math.max(...near.flatMap((name) => {
    const { low, high: top } = bounds(model.shapes.get(name) as NonNullable<ReturnType<Model['shapes']['get']>>)
    return [Math.abs(low[axis]), Math.abs(top[axis])]
  })))
  // ciò che si appende al soffitto scende dalla sua origine (modelli.md, 3.1): qui si alza di quanto è alto, se no starebbe sotto il pavimento
  const hung = near.every((name) => bounds(model.shapes.get(name) as NonNullable<ReturnType<Model['shapes']['get']>>).high[1] < 0.01) ? { up: high } : {}
  const doors = Object.fromEntries(model.points.filter(({ name }) => name.startsWith('pivot_')).map(({ name }) => [name, 1]))

  /** Una fila di copie che non si toccano, con il centro in mezzo. `around`: la palla che ne contiene una; un'anta aperta sporge di un metro. */
  const row = (y: number, copies: readonly Copy[]): { y: number; wide: number; around: number; placed: Placed[] } => {
    const around = Math.hypot(side, deep + (copies.some(({ open }) => open) ? 1 : 0), high / 2)
    let wide = 0
    const placed = copies.map((copy) => {
      const angle = copy.turn * Math.PI / 180, half = side * Math.abs(Math.cos(angle)) + (deep + (copy.open ? 1 : 0)) * Math.abs(Math.sin(angle)) + around / 8
      wide += 2 * half
      return { ...copy, at: [wide - half, y] as const }
    })
    return { y, wide, around, placed: placed.map((copy) => ({ ...copy, at: [copy.at[0] - wide / 2, y] as const })) }
  }
  const sides = row(0, [0, 90, 180, 270].map((turn) => ({ ...what, ...hung, turn: turn + TURNED })))
  const playing = row(-12, [{}, ...(Object.keys(doors).length ? [{ open: doors }] : []), { lod: 'far' }].map((more) => ({ ...what, ...hung, turn: TURNED, ...more })))

  /** Una fila vista da davanti. Nel ritaglio la palla entra tutta, da qualunque altezza si guardi. */
  const view = (name: string, { y, wide, around }: typeof sides, distance: number, more = {}): View => {
    const scale = POINTS / (distance - around)
    return { name, target: [0, y, high / 2], distance, turn: 0, size: [wide * scale, 2 * around * scale].map(Math.round), ...more }
  }
  return {
    things: [], people: [], walls: [], [list]: [...sides.placed, ...playing.placed],
    views: [view('sides', sides, sides.wide * POINTS / WIDE + sides.around, { tilt: 60 }), view('12m', playing, 12), view('28m', playing, 28)],
  }
}
