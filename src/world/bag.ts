// Ciò che un cliente porta con sé: la busta di carta di chi ha comprato (AS-90); dalla fase 2 il cestino o il carrello di chi compra, con la spesa
// che li riempie in tre altezze (AS-89). I pezzi sono in `people.glb` (docs/tecnica/modelli.md, 8.2).
import symbols from '../shared/symbols/shop.json'
import type { Brings } from './carried'
import type { Company } from './furniture'
import type { Layers } from './layers'
import type { PeopleModel, Wear } from './model'
import type { Outfit } from './people'

/** Il nome del pezzo fra quelli delle persone; e quello della stessa busta nell'altra mano, se ne porta due. */
export const BAG = 'bag', OTHER = 'bag_right'
/** Quante buste ha in mano al massimo: una per mano. */
export const IN_HANDS = 2
/** Dove posano le buste nel carrello, negli assi del suo file, in metri: il fondo della vasca, il suo mezzo, e quanto sono lontane fra loro. */
const BASIN = { y: 0.442, z: 0.79 } as const, APART = 0.173
/** Nel carrello una, due o tre, una dietro l'altra (AS-90): il nome del pezzo con tante buste. */
const inCart = (bags: number): string => `cart_bags_${bags}`
/** Carta, colore del negozio per il disco, e il marrone di interno e manici. */
export const bagColors = (company: string): readonly string[] => ['#d3ad78', company, '#8f7048']

/**
 * Le buste che nel file non ci sono, fatte da quella che c'è: la sua gemella per la mano destra, e le buste posate nel carrello. *Perché qui:*
 * sono la stessa forma spostata, e nel file peserebbero sette volte tanto.
 */
export function withBags(pieces: PeopleModel['pieces'], bones: readonly string[]): PeopleModel['pieces'] {
  const bag = pieces.get(BAG)
  if (!bag) return pieces
  const both = (make: (wear: Wear) => Wear): { near: Wear; far: Wear } => ({ near: make(bag.near), far: make(bag.far) })
  return new Map([...pieces, [OTHER, both((wear) => mirrored(wear, bones.indexOf('hand_r')))], ...[1, 2, 3].map((count) => [inCart(count), both((wear) => laid(wear, count))] as const)])
}
/** La stessa busta vista allo specchio, appesa a un altro osso. Il simbolo sul disco resta dritto. */
function mirrored(wear: Wear, bone: number): Wear {
  const flip = <Numbers extends Float32Array | Int8Array>(from: Numbers, each: number): Numbers => { const to = from.slice() as Numbers; for (let i = 0; i < to.length; i += each) to[i] = -to[i]; return to }
  const bones = wear.bones.slice(), index = wear.index.slice(), label = wear.label?.slice() ?? null
  for (let i = 0; i < bones.length; i += 4) bones[i] = bones[i + 1] = bone
  for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]]
  if (label) for (let i = 0; i < label.length; i += 2) label[i] = 1 - label[i]
  return { ...wear, at: flip(wear.at, 3), normals: flip(wear.normals, 4), stout: flip(wear.stout, 4), bones, index, label }
}
/** Tante buste in piedi nella vasca, di traverso, una dietro l'altra. */
function laid(wear: Wear, count: number): Wear {
  const { at, normals, label } = wear, points = at.length / 3, low = [0, 1, 2].map((k) => Math.min(...at.filter((_, i) => i % 3 === k))), high = [0, 1, 2].map((k) => Math.max(...at.filter((_, i) => i % 3 === k)))
  const many = <Numbers extends Float32Array | Int8Array | Uint8Array | Uint16Array>(from: Numbers, change: (value: number, i: number, nth: number) => number = (value) => value): Numbers => {
    const to = new (from.constructor as new (length: number) => Numbers)(from.length * count)
    for (let nth = 0; nth < count; nth++) for (let i = 0; i < from.length; i++) to[nth * from.length + i] = change(from[i], i, nth)
    return to
  }
  // un quarto di giro: ciò che era di lato adesso è davanti
  const spun = (from: Float32Array | Int8Array, i: number, each: number): number => [-from[i + 2], from[i], from[i - 2]][i % each] ?? from[i]
  const middle = [(low[2] + high[2]) / 2, low[1], (low[0] + high[0]) / 2]
  return {
    at: many(at, (_, i, nth) => [-at[i + 2] + middle[0], at[i] - middle[1] + BASIN.y, at[i - 2] - middle[2] + BASIN.z + (nth - (count - 1) / 2) * APART][i % 3]),
    normals: many(normals, (_, i) => spun(normals, i, 4)), data: many(wear.data), label: label && many(label),
    bones: many(wear.bones), stout: many(wear.stout), index: many(wear.index, (value, _, nth) => value + nth * points),
  }
}

/** I colori della spesa: rosso, giallo, verde, blu, bianco e marrone. Il modello sa che cosa è di che colore. */
const GROCERIES = ['#d9483b', '#f2c230', '#62ad4b', '#2f6fb5', '#f7f3e8', '#c9803c'], HEAPS = ['few', 'half', 'full']
/**
 * I pezzi di ciò che porta. Il cestino ha i due colori del negozio, il secondo è il disco; il carrello è chiaro, con manico, bordo e dischi del
 * colore del negozio, e il telaio scuro. Tutti e due hanno un posto loro: il cestino va a terra mentre si prende, il carrello non gira con chi
 * lo spinge (docs/tecnica/negozio-3d.md, 7.5).
 */
export function broughtBy({ what, fill, bags, out }: Brings, { main, second }: Company): Outfit['wears'] {
  const inHands: Outfit['wears'] = [BAG, OTHER].slice(0, bags).map((shape) => ({ part: 'load', shape, colors: bagColors(main) }))
  if (what === 'bag') return inHands
  const empty: Outfit['wears'][number] = { part: 'more', shape: what, apart: true, colors: what === 'basket' ? [main, second, '#2f3a3d'] : ['#e9ece8', main, '#4b5558'] }
  if (bags) return [empty, ...(out ? inHands : [{ part: 'load', apart: true, shape: inCart(bags), colors: bagColors(main) } as const])]
  return fill ? [empty, { part: 'load', apart: true, shape: `${what}_${HEAPS[fill - 1]}`, colors: GROCERIES }] : [empty]
}

/** Lato di un tracciato di `shop.json`; quanto del disco occupa il simbolo, come sull'insegna; e il suo bianco. */
const SQUARE = 24, FILLS = 0.75, WHITE = '#f7f7f2'
const PATHS = Object.values(symbols)

/** Il simbolo del negozio sul disco della busta (AS-48): uno strato in mezzo a quelli dei visi. */
export function drawSymbol(layers: Pick<Layers, 'one'>, layer: number, size: number, symbol: number): void {
  layers.one(layer, (pen) => {
    const scale = (size * FILLS) / SQUARE, from = (size - size * FILLS) / 2
    pen.setTransform(scale, 0, 0, scale, from, from)
    pen.fillStyle = WHITE
    pen.fill(new Path2D(PATHS[symbol]))
  })
}
