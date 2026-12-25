// I vestiti dei due proprietari e dei venti clienti della fase 1 (AS-79, AS-81, AS-88). Finché non c'è `wardrobe.json`
// (docs/tecnica/modelli.md, 8.3) si ricombinano i pezzi della prima persona; poi li dà `dress`, in `src/shared/dress.ts`.
import type { PersonLook } from '../shared/frame'
import faces from '../shared/symbols/faces.json'
import type { Layers } from './layers'
import type { Outfit } from './people'

/** AS-79. L'ultimo, il bianco, qui tira al freddo: quello caldo del documento (`#e9e6df`), da dietro, sembrava una testa pelata. */
const SKIN = ['#f7dcc6', '#eec5a3', '#dfab82', '#c98e63', '#aa704a', '#875437', '#663e2a', '#4a2e21']
const HAIR = ['#2a2422', '#4a3226', '#6f4a30', '#9a6a3f', '#d9b36c', '#a8502a', '#a7a5a0', '#d3d7da']
/** Le maglie dei clienti: tessuto, bordi, girocollo. Mai il blu scuro del proprietario. */
const TOPS = [
  ['#c8502f', '#9c3b22', '#f4f5f2'], ['#e0a526', '#b98413', '#fff5e0'], ['#4a8f5c', '#356b43', '#f4f5f2'], ['#8a5aa8', '#684080', '#f4f5f2'], ['#e77f93', '#c45d72', '#fff5e0'],
  ['#5aa7c9', '#3d829f', '#f4f5f2'], ['#8c8f92', '#64676a', '#f4f5f2'], ['#7a4a2b', '#5a3520', '#f7ebc8'], ['#d9d4c5', '#b5af9e', '#8c8f92'], ['#b23a5e', '#8a2a47', '#f4f5f2'],
]
const PANTS = ['#4a6f9f', '#3a3f45', '#8a7455', '#5b6b4a', '#7d8790']
const SHOES = [['#f7f7f4', '#cfd6d8', '#f7f7f4'], ['#2b3638', '#f4f5f2', '#2b3638'], ['#aa4a36', '#f4f5f2', '#f4f5f2']]

const outfit = (skin: string, hair: string, top: readonly string[], pants: string, shoes: readonly string[]): Outfit => ({
  skin,
  wears: [
    { part: 'hair', shape: 'hair_quiff', colors: [hair] }, { part: 'top', shape: 'top_hoodie', colors: top },
    { part: 'pants', shape: 'pants_jeans', colors: [pants] }, { part: 'shoes', shape: 'shoes_low', colors: shoes },
  ],
})
const OWNERS = 2, CUSTOMERS = 20
const OWNER_TOP = ['#2f4a75', '#22385b', '#f4f5f2']
/** Prima i due avatar, poi i clienti. */
const OUTFITS: readonly Outfit[] = [
  outfit(SKIN[1], '#5b3a26', OWNER_TOP, PANTS[0], SHOES[0]), outfit(SKIN[3], HAIR[0], OWNER_TOP, PANTS[0], SHOES[0]),
  ...Array.from({ length: CUSTOMERS }, (_, i) => outfit(SKIN[(i * 3) % SKIN.length], HAIR[(i * 5 + 1) % HAIR.length], TOPS[i % TOPS.length], PANTS[(i * 2 + (i >= TOPS.length ? 1 : 0)) % PANTS.length], SHOES[i % SHOES.length])),
]
const numberOf = ({ kind, look }: PersonLook): number => (kind === 'owner' ? look % OWNERS : OWNERS + (look % CUSTOMERS))
export const outfitOf = (person: PersonLook): Outfit => OUTFITS[numberOf(person)]

// ---------------------------------------------------------------- i visi (AS-87)
export const MOODS = ['happy', 'calm', 'upset'] as const
export type Mood = (typeof MOODS)[number]
type Drawing = readonly { readonly fill: string; readonly path: string }[]
const FACES = faces as unknown as Readonly<Record<string, Readonly<Record<Mood, Drawing>>>>
/** Lato di un tracciato di `faces.json`. */
const SQUARE = 24

/** Uno strato per ogni vestito e ogni umore: le sopracciglia sono del colore dei capelli. */
export const FACE_LAYERS = OUTFITS.length * MOODS.length
export const faceOf = (person: PersonLook, mood: Mood): number => numberOf(person) * MOODS.length + MOODS.indexOf(mood)
export function drawFaces(layers: Layers): void {
  layers.draw((pen, layer, size) => {
    const { wears } = OUTFITS[Math.floor(layer / MOODS.length)], [hair] = wears.find(({ part }) => part === 'hair')?.colors ?? ['#2a2422']
    pen.setTransform(size / SQUARE, 0, 0, size / SQUARE, 0, 0)
    for (const { fill, path } of FACES.owner[MOODS[layer % MOODS.length]]) {
      pen.fillStyle = fill === 'hair' ? hair : fill
      pen.fill(new Path2D(path))
    }
  })
}
