// Dalle voci del guardaroba (docs/tecnica/modelli.md, 8.3) a ciò che serve per disegnare una persona: i pezzi con i loro colori, la
// corporatura e il viso (AS-79, AS-81, AS-87).
import type { Dress, Head } from '../shared/dress'
import faces from '../shared/symbols/faces.json'
import type { Layers } from './layers'
import { PARTS } from './people'
import type { Look, Outfit, Part } from './people'

/** Tutto ciò che `dress` dà a una persona. */
export type Items = ReturnType<Dress>

const isPart = (part: string): part is Part => (PARTS as readonly string[]).includes(part)
/** Che cosa indossa. La pelle è un colore del corpo; viso e corporatura non sono pezzi: hanno le loro funzioni, qui sotto. */
export function outfitOf(items: Items): Outfit {
  const skin = items.find(({ part }) => part === 'skin')
  if (!skin) throw new Error('guardaroba: una persona è senza pelle')
  return { skin: skin.colors[0], wears: items.flatMap(({ part, shape, colors }) => (isPart(part) ? [{ part, shape, colors }] : [])) }
}

/** Quanto si allarga il corpo: 0 è la forma del modello, 1 una persona molto robusta (modelli.md, 8.2). */
export const BUILDS: Readonly<Record<string, number>> = { slim: -0.3, medium: 0, sturdy: 0.5, heavy: 1 }
/** Chi non ha una corporatura sua è medio. */
export function stoutOf(items: Items): number {
  const { shape } = items.find(({ part }) => part === 'build') ?? { shape: 'medium' }
  if (!Object.hasOwn(BUILDS, shape)) throw new Error(`guardaroba: la corporatura «${shape}» non esiste`)
  return BUILDS[shape]
}

/** Quanto è grande la testa, e di quanti metri sta avanti (AS-84, AS-86): i numeri del guardaroba sono su mille e in millimetri. */
export const headOf = ({ size, ahead }: ReturnType<Head>): Pick<Look, 'head' | 'stoop'> => ({ head: size / 1000, stoop: ahead / 1000 })

// ---------------------------------------------------------------- i visi (AS-87)
export const MOODS = ['happy', 'calm', 'upset'] as const
export type Mood = (typeof MOODS)[number]
type Drawing = readonly { readonly fill: string; readonly path: string }[]
const FACES = Object.entries(faces as unknown as Readonly<Record<string, Readonly<Record<Mood, Drawing>>>>)
/** Lato di un tracciato di `faces.json`. */
const SQUARE = 24
/** Il colore che vuol dire «come i capelli»: è quello delle sopracciglia. */
const LIKE_HAIR = 'hair'

/** Due strati per ogni umore di ogni viso: il disegno, e subito dopo le sopracciglia da sole, che la scheda grafica colora come i capelli. */
export const FACE_LAYERS = FACES.length * MOODS.length * 2
/** Lo strato del disegno, che è sempre pari. */
export function faceOf(items: Items, mood: Mood): number {
  const shape = items.find(({ part }) => part === 'face')?.shape, at = FACES.findIndex(([name]) => name === shape)
  if (at < 0) throw new Error(`guardaroba: il viso «${shape}» non è in faces.json`)
  return (at * MOODS.length + MOODS.indexOf(mood)) * 2
}
export function drawFaces(layers: Pick<Layers, 'draw'>): void {
  layers.draw((pen, layer, size) => {
    // dopo i visi vengono altri disegni, che non sono suoi
    if (layer >= FACE_LAYERS) return
    const [, moods] = FACES[Math.floor(layer / 2 / MOODS.length)], brows = layer % 2 === 1
    pen.setTransform(size / SQUARE, 0, 0, size / SQUARE, 0, 0)
    for (const { fill, path } of moods[MOODS[Math.floor(layer / 2) % MOODS.length]]) {
      if ((fill === LIKE_HAIR) !== brows) continue
      // delle sopracciglia conta solo dove sono
      pen.fillStyle = brows ? '#ffffff' : fill
      pen.fill(new Path2D(path))
    }
  })
}
