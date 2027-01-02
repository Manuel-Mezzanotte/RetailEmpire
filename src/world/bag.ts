// Ciò che un cliente porta con sé: la busta di carta di chi ha comprato (AS-90); dalla fase 2 il cestino o il carrello di chi compra, con la spesa
// che li riempie in tre altezze (AS-89). I pezzi sono in `people.glb` (docs/tecnica/modelli.md, 8.2).
import symbols from '../shared/symbols/shop.json'
import type { Brings } from './carried'
import type { Company } from './furniture'
import type { Layers } from './layers'
import type { Outfit } from './people'

/** Il nome del pezzo fra quelli delle persone. */
export const BAG = 'bag'
/** Carta, colore del negozio per il disco, e il marrone di interno e manici. */
export const bagColors = (company: string): readonly string[] => ['#d3ad78', company, '#8f7048']

/** I colori della spesa: rosso, giallo, verde, blu, bianco e marrone. Il modello sa che cosa è di che colore. */
const GROCERIES = ['#d9483b', '#f2c230', '#62ad4b', '#2f6fb5', '#f7f3e8', '#c9803c'], HEAPS = ['few', 'half', 'full']
/**
 * I pezzi di ciò che porta. Il cestino ha i due colori del negozio, il secondo è il disco; il carrello è chiaro, con manico, bordo e dischi del
 * colore del negozio, e il telaio scuro. Tutti e due hanno un posto loro: il cestino va a terra mentre si prende, il carrello non gira con chi
 * lo spinge (docs/tecnica/negozio-3d.md, 7.5).
 */
export function broughtBy({ what, fill }: Brings, { main, second }: Company): Outfit['wears'] {
  if (what === 'bag') return [{ part: 'more', shape: BAG, colors: bagColors(main) }]
  const empty: Outfit['wears'][number] = { part: 'more', shape: what, apart: true, colors: what === 'basket' ? [main, second, '#2f3a3d'] : ['#e9ece8', main, '#4b5558'] }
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
