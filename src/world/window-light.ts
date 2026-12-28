// La luce dalle finestre (docs/tecnica/negozio-3d.md, 5.3; CO-127): una striscia chiara sul pavimento davanti a ogni vetro di un muro esterno.
// È un disegno visto dall'alto, non una luce vera: lo legge il pavimento, secondo il posto.
import { DataTexture, LinearFilter, RedFormat } from 'three'
import type { CatalogId, Edge } from '../shared/basics'
import { COLUMNS, ROWS } from '../shared/basics'
import type { StructureLook } from '../shared/frame'
import { edgesOf } from './grid'
import { getStructure } from '../catalog'
import { INNER, OUT, WallMap, roomsOf } from './walls'

/** Quanto è lunga la striscia, in caselle (la tabella di CO-127). */
const LONG: Readonly<Partial<Record<CatalogId, number>>> = { 'structure-wall-with-window': 1, 'structure-wall-with-large-window': 2, 'structure-window': 3, 'structure-door': 2 }
/** Quanti punti ha un metro, e in quanti metri la striscia sfuma dove non c'è né un muro né altra luce. */
const POINTS = 10, SOFT = 0.4
/** Il numero di chi non ha luce: sopra è la striscia di dentro; sotto resta posto per quella che di notte esce (fase 2). */
const DARK = 127
/** I quattro lati di una casella, come in `OUT`, e fra uno e il successivo l'angolo: un bit l'uno. */
const CORNER = 4

/** Una casella che prende luce, e verso quali lati e angoli la perde. */
export interface Lit { readonly col: number; readonly row: number; readonly fades: number }

/** Le caselle di un piano che prendono luce dalle finestre. La striscia va dritta, e si ferma al primo muro. */
export function litCells(structure: StructureLook, floor: number): Lit[] {
  const roomAt = roomsOf(structure, floor), walls = new WallMap(structure), lit = new Set<number>()
  const numberOf = (col: number, row: number): number => row * (COLUMNS + 2) + col
  const wallTo = (col: number, row: number, way: number): boolean =>
    !!walls.at({ floor, col: way === 1 ? col + 1 : col, row: way === 2 ? row + 1 : row, side: way % 2 ? 'west' : 'north' })
  for (const { edge, piece } of structure.edges) {
    const long = LONG[piece], side = walls.at(edge)?.side ?? INNER
    if (!long || edge.floor !== floor || side === INNER) continue
    const [outX, outZ] = OUT[side]
    for (const one of edgesOf(edge, getStructure(piece).width)) {
      let { col, row } = insideOf(one, side)
      // il portone di un retro non dà luce
      if (piece === 'structure-door' && structure.uses[roomAt(col, row) - 1] !== 'sales') continue
      for (let i = 0; i < long; i++) {
        lit.add(numberOf(col, row))
        if (wallTo(col, row, (side + 2) % 4)) break
        col -= outX
        row -= outZ
      }
    }
  }
  const lights = (col: number, row: number): boolean => lit.has(numberOf(col, row))
  return [...lit].map((number) => {
    const col = number % (COLUMNS + 2), row = (number - col) / (COLUMNS + 2)
    let fades = 0
    for (let way = 0; way < 4; way++) {
      const [x, z] = OUT[way], [nextX, nextZ] = OUT[(way + 1) % 4], open = lights(col + x, row + z)
      if (!open && !wallTo(col, row, way)) fades |= 1 << way
      // due lati illuminati, e l'angolo in mezzo no: la striscia accanto è più corta
      if (open && lights(col + nextX, row + nextZ) && !lights(col + x + nextX, row + z + nextZ)) fades |= 1 << (way + CORNER)
    }
    return { col, row, fades }
  })
}
/** La casella dentro l'edificio, accanto a un bordo di un muro esterno. */
function insideOf({ col, row, side: along }: Edge, side: number): { col: number; row: number } {
  return along === 'north' ? { col, row: side === 0 ? row : row - 1 } : { col: side === 3 ? col : col - 1, row }
}

/** Quanta luce c'è in un punto di una casella illuminata, da 0 a 1. `x` e `z`: dal suo angolo a nord-ovest, in metri. */
export function lightAt(fades: number, x: number, z: number): number {
  const off = [z, 1 - x, 1 - z, x]
  let near = SOFT
  for (let way = 0; way < 4; way++) {
    if (fades & (1 << way)) near = Math.min(near, off[way])
    if (fades & (1 << (way + CORNER))) near = Math.min(near, Math.max(off[way], off[(way + 1) % 4]))
  }
  const t = Math.max(0, near / SOFT)
  return t * t * (3 - 2 * t)
}

/** Il disegno della luce, visto dall'alto: un numero per punto, su tutto il lotto. */
export class WindowLight {
  readonly texture = new DataTexture(new Uint8Array(COLUMNS * ROWS * POINTS * POINTS).fill(DARK), COLUMNS * POINTS, ROWS * POINTS, RedFormat)
  private lit: readonly Lit[] = []
  private said = ''

  constructor() {
    this.texture.magFilter = this.texture.minFilter = LinearFilter
    this.texture.needsUpdate = true
  }

  /** Lo ridisegna solo se la luce è cambiata: dipingendo, per esempio, resta quello. */
  show(structure: StructureLook, floor: number): void {
    const lit = litCells(structure, floor), says = lit.map(({ col, row, fades }) => `${col} ${row} ${fades}`).join()
    if (says === this.said) return
    this.said = says
    for (const { col, row } of this.lit) this.fill(col, row, () => 0)
    for (const { col, row, fades } of lit) this.fill(col, row, (x, z) => lightAt(fades, x, z))
    this.lit = lit
    this.texture.needsUpdate = true
  }
  private fill(col: number, row: number, light: (x: number, z: number) => number): void {
    const points = this.texture.image.data
    if (!points) return
    for (let i = 0; i < POINTS * POINTS; i++) {
      const across = i % POINTS, down = Math.floor(i / POINTS)
      points[((row - 1) * POINTS + down) * COLUMNS * POINTS + (col - 1) * POINTS + across] = DARK + Math.round((255 - DARK) * light((across + 0.5) / POINTS, (down + 0.5) / POINTS))
    }
  }
  dispose(): void { this.texture.dispose() }
}
