// La busta di carta di chi ha comprato (AS-90): il pezzo è `bag`, in `people.glb` (docs/tecnica/modelli.md, 8.2).
import symbols from '../shared/symbols/shop.json'
import type { Layers } from './layers'

/** Il nome del pezzo fra quelli delle persone. */
export const BAG = 'bag'
/** Carta, colore del negozio per il disco, e il marrone di interno e manici. */
export const bagColors = (company: string): readonly string[] => ['#d3ad78', company, '#8f7048']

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
