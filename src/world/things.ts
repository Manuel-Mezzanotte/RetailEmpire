// Le cose del negozio con cui si parla alla pagina (docs/tecnica/formati.md, 11): se sono la stessa, dove stanno, che cosa se ne dice.
import type { Edge, Tint } from '../shared/basics'
import type { FurnitureLook } from '../shared/frame'
import { TRUCK } from '../shared/frame'
import { cellNumber } from '../shared/basics'
import type { Thing, WorldEvent } from '../shared/world'
import type { Catalog } from './catalog'
import { extentOf } from './catalog'
import { edgeKey, edgeLine, standing } from './grid'
import type { Playback } from './playback'

export type About = Extract<WorldEvent, { is: 'over' }>['about']

export function sameThing(a: Thing | null, b: Thing | null): boolean {
  return nameOf(a) === nameOf(b)
}

/** Un nome per ogni cosa: due cose uguali hanno lo stesso. */
function nameOf(thing: Thing | null): string {
  if (!thing) return ''
  if ('furniture' in thing) return `furniture ${thing.furniture} ${thing.shelf ?? ''}`
  if ('person' in thing) return `person ${thing.person}`
  if ('wall' in thing) return `wall ${edgeKey(thing.wall)} ${thing.side}`
  if ('cell' in thing) return `cell ${thing.cell.floor} ${thing.cell.col} ${thing.cell.row}`
  return Object.keys(thing)[0]
}

/** Il punto del pavimento in cui sta una cosa, e a che piano. `null` se non c'è più. */
export function whereIs(play: Playback, catalog: Catalog, thing: Thing): { x: number; z: number; floor: number } | null {
  const { shop, motion, rows } = play
  const person = (slot: number | undefined): { x: number; z: number; floor: number } | null => {
    const row = slot === undefined ? undefined : rows.get(slot)
    return row === undefined ? null : { x: motion.x[row], z: motion.z[row], floor: motion.floor(row) }
  }
  if ('furniture' in thing) {
    const shown = shop.furnitureById(thing.furniture)
    return shown && { ...standing(shown.now.place, extentOf(catalog, shown.now.model)), floor: shown.now.place.floor }
  }
  if ('person' in thing) return person(shop.personById(thing.person)?.who)
  if ('owner' in thing) return person(shop.owner()?.who)
  if ('truck' in thing) return person(TRUCK)
  if ('wall' in thing) {
    const line = edgeLine(thing.wall)
    return { x: (line.x1 + line.x2) / 2, z: (line.z1 + line.z2) / 2, floor: thing.wall.floor }
  }
  if ('cell' in thing) return { x: thing.cell.col - 0.5, z: thing.cell.row - 0.5, floor: thing.cell.floor }
  if ('dock' in thing) {
    const cells = shop.structure.dockCells
    if (!cells.length) return null
    return { x: cells.reduce((sum, cell) => sum + cell.col - 0.5, 0) / cells.length, z: cells.reduce((sum, cell) => sum + cell.row - 0.5, 0) / cells.length, floor: 0 }
  }
  const doors = shop.structure.edges.filter(({ opens }) => opens)
  // l'insegna sta sopra l'ingresso: quello più a sud
  const entrance = doors.reduce<Edge | null>((best, { edge }) => (!best || edge.row > best.row ? edge : best), null)
  return entrance && { x: entrance.col, z: entrance.row - 1, floor: 0 }
}

/** Il pezzo di muro che copre un bordo, anche se comincia più a nord o più a ovest. */
export function pieceAt(play: Playback, catalog: Catalog, edge: Edge): Playback['shop']['structure']['edges'][number] | null {
  for (const piece of play.shop.structure.edges) {
    const at = piece.edge, wide = catalog.piece(piece.piece)?.width ?? 1
    if (at.floor !== edge.floor || at.side !== edge.side) continue
    const along = at.side === 'north' ? edge.col - at.col : edge.row - at.row, across = at.side === 'north' ? edge.row - at.row : edge.col - at.col
    if (across === 0 && along >= 0 && along < wide) return piece
  }
  return null
}

/** Che cosa dire di una cosa a chi ci passa sopra con il mouse. */
export function aboutOf(play: Playback, catalog: Catalog, thing: Thing | null): About {
  if (!thing) return null
  if ('furniture' in thing) return play.shop.furnitureById(thing.furniture)?.now ?? null
  if ('wall' in thing) {
    const piece = pieceAt(play, catalog, thing.wall)
    return piece && { piece: piece.piece }
  }
  if ('dock' in thing) return { crates: play.shop.dock.filter(Boolean).length }
  return null
}

/** La tinta di ciò che si indica con il contagocce: `null` è il colore di partenza. */
export function tintOf(play: Playback, thing: Thing | null): Tint | null | undefined {
  const { floorTints, wallTints } = play.shop.structure
  if (thing && 'cell' in thing) {
    const tint = floorTints[thing.cell.floor]?.[cellNumber({ ...thing.cell, floor: 0 })]
    return tint === undefined || tint === UNPAINTED ? null : tint
  }
  if (thing && 'wall' in thing) return wallTints.find(({ edge }) => edgeKey(edge) === edgeKey(thing.wall))?.tints[thing.side] ?? null
  return undefined
}

/** In `floorTints`, una casella mai dipinta. */
export const UNPAINTED = 255

/** «Frigorifero a due porte 1» (CO-123), nella lingua di chi gioca. */
export function callName(catalog: Catalog, furniture: FurnitureLook, language: 'it' | 'en'): string {
  return `${catalog.furniture(furniture.model)?.name[language] ?? furniture.model} ${furniture.number}`
}
