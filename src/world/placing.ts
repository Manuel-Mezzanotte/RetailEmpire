// Se ciò che si ha in mano può stare lì (docs/tecnica/negozio-3d.md, 6.3). Lo decidono le regole, con `rules/placement`: la porta
// arriva con il giro 1. Fino ad allora qui c'è un controllo semplice, nell'ordine di CO-54, che vede solo ciò che salta all'occhio.
import type { Cell, Cents, Edge, Place } from '../shared/basics'
import { cellNumber } from '../shared/basics'
import type { FurnitureLook } from '../shared/frame'
import type { Reason } from '../shared/reasons'
import type { Held } from '../shared/world'
import type { Catalog } from './catalog'
import { extentOf } from './catalog'
import { LOTS, cellsOf, edgeKey, inside, onGrid } from './grid'
import type { Playback } from './playback'
import { pieceAt } from './things'

/** Il risultato: perché no, e per un pezzo di muro che cosa copre e quanto resta dopo. */
export interface Verdict {
  readonly why: Reason | null
  readonly replaces?: { readonly piece: string; readonly back: Cents }
  readonly after?: Cents
}

export function judge(play: Playback, catalog: Catalog, what: Held, at: Place | Edge): Verdict {
  if ('model' in what && 'facing' in at) return { why: whyNotFurniture(play, catalog, what.model, what.moving, at) }
  if ('piece' in what && 'side' in at) return judgePiece(play, catalog, what, at)
  return { why: null }
}

/** La stanza di una casella: 0 fuori. */
export function roomAt(play: Playback, cell: Cell): number {
  return onGrid(cell) ? play.shop.structure.rooms[cell.floor]?.[cellNumber({ ...cell, floor: 0 })] ?? 0 : 0
}
function useAt(play: Playback, cell: Cell): 'sales' | 'back' | 'dock' | null {
  const room = roomAt(play, cell)
  return room ? play.shop.structure.uses[room - 1] ?? null : null
}

function whyNotFurniture(play: Playback, catalog: Catalog, id: string, moving: number | undefined, place: Place): Reason | null {
  const model = catalog.furniture(id), cells = cellsOf(place, extentOf(catalog, id)), { structure, balance } = play.shop
  const lots = LOTS.filter((_, number) => number === 0 || structure.lots.includes(number))
  if (cells.some((cell) => !lots.some((lot) => inside(lot, cell.col - 0.5, cell.row - 0.5)))) return { code: 'place.notYours' }

  const needs = !model || model.stands === 'yard' ? 'outside' : model.customers !== 'none' ? 'sales' : 'back'
  if (cells.some((cell) => (useAt(play, cell) ?? 'outside') !== needs)) return { code: 'place.wrongRoom', needs }

  for (const other of play.shop.furniture.values()) {
    if (other.now.id === moving || other.now.place.floor !== place.floor) continue
    if ((catalog.furniture(other.now.model)?.stands ?? 'floor') !== (model?.stands ?? 'floor')) continue
    const taken = cellsOf(other.now.place, extentOf(catalog, other.now.model))
    if (taken.some((cell) => cells.some(({ col, row }) => col === cell.col && row === cell.row))) return { code: 'place.taken', by: namedOf(other.now) }
  }
  if (structure.dockCells.some((cell) => cells.some(({ col, row }) => col === cell.col && row === cell.row))) return { code: 'place.taken', by: 'dock' }

  const has = (col: number, row: number): boolean => cells.some((cell) => cell.col === col && cell.row === row)
  for (const { edge, piece, opens } of structure.edges) {
    if (edge.floor !== place.floor) continue
    const north = edge.side === 'north', wide = catalog.piece(piece)?.width ?? 1
    for (let i = 0; i < wide; i++) {
      const col = edge.col + (north ? i : 0), row = edge.row + (north ? 0 : i)
      const here = has(col, row), beyond = has(col - (north ? 0 : 1), row - (north ? 1 : 0))
      if (here && beyond) return { code: 'place.wallBetween' }
      if (opens && (here || beyond)) return { code: 'place.doorBlocked' }
    }
  }
  if (structure.truckPath.some((cell) => has(cell.col, cell.row))) return { code: 'place.truckBlocked' }
  return moving === undefined ? tooPoor(model?.price ?? 0, balance) : null
}

function judgePiece(play: Playback, catalog: Catalog, what: Extract<Held, { piece: string }>, at: Edge): Verdict {
  const model = catalog.piece(what.piece), wide = model?.width ?? 1, { balance } = play.shop
  const covered = new Map<string, { piece: string; back: Cents }>()
  for (let i = 0; i < wide; i++) {
    const edge: Edge = at.side === 'north' ? { ...at, col: at.col + i } : { ...at, row: at.row + i }
    const beyond: Cell = at.side === 'north' ? { ...edge, row: edge.row - 1 } : { ...edge, col: edge.col - 1 }
    const old = pieceAt(play, catalog, edge)
    if (!old || (roomAt(play, edge) === 0) === (roomAt(play, beyond) === 0)) return { why: { code: 'wall.needsOuter' } }
    covered.set(edgeKey(old.edge), { piece: old.piece, back: old.back })
  }
  const [first] = covered.values()
  if (covered.size === 1 && first.piece === what.piece) return { why: { code: 'wall.same', piece: what.piece } }
  let back = 0
  for (const old of covered.values()) back += old.back
  const after = balance + back - (what.moving ? 0 : model?.price ?? 0)
  return { why: after < 0 ? { code: 'money.short', missing: -after } : null, replaces: { piece: first.piece, back }, after }
}

const namedOf = (now: FurnitureLook): { id: number; model: string; number: number } => ({ id: now.id, model: now.model, number: now.number })
const tooPoor = (price: Cents, balance: Cents): Reason | null => (price > balance ? { code: 'money.short', missing: price - balance } : null)
