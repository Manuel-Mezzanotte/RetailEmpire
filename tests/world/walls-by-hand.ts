// Dove stanno i muri del negozio di partenza (CO-07), riscritti a mano: alti 3,2 metri; quelli esterni spessi 16 cm, tutti verso fuori; quelli
// fra due stanze 8, a cavallo della linea.
import type { Edge } from '../../src/shared/basics'
import type { StructureLook } from '../../src/shared/frame'
import { getStructure } from '../../src/catalog'

export const HIGH = 3.2, OUTSIDE = 0.16, HALF = 0.04

/** Un bordo di muro: fra `from` e `to` il suo spessore, da `start` per un metro la sua lunghezza. `north`: corre da ovest a est. */
export interface WallBox { readonly edge: Edge; readonly north: boolean; readonly from: number; readonly to: number; readonly start: number }

/** Bordo per bordo, dal lato di fuori di ognuno. */
export function wallBoxes({ edges }: Pick<StructureLook, 'edges'>): WallBox[] {
  return edges.flatMap(({ edge, piece }) => Array.from({ length: getStructure(piece).width ?? 1 }, (_, i) => {
    const north = edge.side === 'north', one: Edge = north ? { ...edge, col: edge.col + i } : { ...edge, row: edge.row + i }
    const line = (north ? one.row : one.col) - 1, start = (north ? one.col : one.row) - 1
    // a sud e a est del muro si è fuori: la sala finisce alla riga 77 e alla colonna 61, il retro alla riga 72 e alla colonna 68
    const inner = north ? false : line === 61 && one.row <= 72, after = north ? line >= 72 : line >= 61
    return { edge: one, north, start, from: inner ? line - HALF : after ? line : line - OUTSIDE, to: inner ? line + HALF : after ? line + OUTSIDE : line }
  }))
}
/** Una sequenza fissa di numeri fra 0 e 1. */
export function dice(seed: number): () => number { return () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647 }
