// Se un arredo, o un pezzo del piazzale, può stare lì: i controlli di CO-54, nell'ordine, e ci si ferma al primo che non va
// (docs/tecnica/regole.md, 7). Guardano e basta.
import { LOTS, getFurniture, type Area } from '../../catalog'
import { COLUMNS, ROWS, cellFrom, cellNumber, type CatalogId, type Cell, type Cents, type Id, type Place } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { cellsToKeep } from '../plan/access'
import { FACINGS, areaCells, cellBeside, edgeNumber, edgeOf } from '../plan/cells'
import { named, nextNumber } from '../plan/names'
import { areaOf, blocks, footprint, type Placed, type Plan } from '../plan/plan'
import { findById } from '../state'
import { wrongRoom } from './rooms'
import { closes, doorBlocked, linesMeet, type Trial } from './ways'

/** Ciò che si ha in mano: un arredo da comprare o, con `moving`, uno da spostare (CO-65). */
export interface InHand { readonly model: CatalogId; readonly moving?: Id }
/** In un messaggio, l'id di ciò che si ha in mano e non è ancora nato: gli id veri cominciano da 1. */
export const NOT_BORN: Id = 0

export function checkPlacement(plan: Plan, { model, moving }: InHand, place: Place, balance: Cents): Reason | null {
  if (!isPlace(place)) return { code: 'impossible' }
  const before = moving === undefined ? null : findById(plan.furniture, moving)
  if (before === undefined) return { code: 'gone' }
  // se si sposta, le sue caselle di adesso sono libere. Se è nuovo ha già il numero che prenderebbe (CO-123)
  const others = before ? plan.furniture.filter((other) => other !== before) : plan.furniture
  const piece: Placed = before ? { ...before, place } : { id: NOT_BORN, model, number: nextNumber(others, model), place, state: 'ghost' }
  const area = areaOf(piece.model, place)
  if (!isMine(plan, area)) return { code: 'place.notYours' }

  const cells = areaCells(area), needs = wrongRoom(plan, piece.model, place, cells)
  if (needs) return { code: 'place.wrongRoom', needs }
  // 3, 6 e 8: il pavimento, i sostegni e gli arrivi delle scale arrivano con i loro arredi
  return taken(plan, piece, others, cells)
    ?? (straddles(plan, cells) ? { code: 'place.wallBetween' } : null)
    ?? inPlace(plan, piece, before)
    ?? (plan.structure.truckPath.some((cell) => cells.includes(cellNumber(cell))) ? { code: 'place.truckBlocked' } : null)
    // 12 e 13: le corsie dalla fase 2, i 1.500 arredi dalla 4
    // spostare è gratis (CO-65)
    ?? tooPoor(before ? 0 : getFurniture(piece.model).price, balance)
}

/** Le righe 7, 9, 10 e 10 bis, con l'arredo già lì. */
function inPlace(plan: Plan, piece: Placed, before: Placed | null): Reason | null {
  const furniture = before ? plan.furniture.map((other) => (other === before ? piece : other)) : [...plan.furniture, piece]
  const trial: Trial = { ...plan, furniture, stand: standWith(plan, piece, before) }
  return doorBlocked(trial) ?? closes(trial) ?? linesMeet(trial, piece)
}
/** Dove si può stare con l'arredo già lì: contano anche le sagome (CO-49), e se si sposta le caselle di adesso tornano libere (CO-65). */
function standWith(plan: Plan, { model, place }: Pick<Placed, 'model' | 'place'>, before: Placed | null): Uint8Array {
  const stand = plan.solid.slice()
  if (before) for (const cell of footprint(before.model, before.place)) stand[cell] = plan.ground[cell]
  if (blocks(model)) for (const cell of footprint(model, place)) stand[cell] = 0
  return stand
}

/** Una casella da lasciare libera, e se lo è. */
export interface KeptCell { readonly cell: Cell; readonly free: boolean }
/**
 * Le caselle da lasciare libere davanti a ciò che si ha in mano (CO-47), se finisse lì: si dipingono a terra intorno alla sagoma. Guarda solo
 * lo spazio suo: gli altri motivi di CO-54 li dice `checkPlacement`. Vuoto se si usa senza avvicinarsi, o se il posto è fuori dai propri terreni.
 */
export function spaceFor(plan: Plan, { model, moving }: InHand, place: Place): readonly KeptCell[] {
  if (!isPlace(place) || !isMine(plan, areaOf(model, place))) return []
  const before = moving === undefined ? null : findById(plan.furniture, moving) ?? null
  return cellsToKeep({ ...plan, stand: standWith(plan, { model, place }, before) }, { model, place }).map(({ cell, free }) => ({ cell: cellFrom(cell), free }))
}

/** L'ultimo controllo: i soldi. Ciò che è gratis si fa anche con il saldo sotto zero. */
export const tooPoor = (cost: Cents, balance: Cents): Reason | null => (cost > 0 && cost > balance ? { code: 'money.short', missing: cost - balance } : null)

const isPlace = ({ col, row, floor, facing }: Place): boolean =>
  [col, row, floor].every((value) => Number.isSafeInteger(value)) && floor >= 0 && FACINGS.includes(facing)

/** Se tutte le caselle sono in un terreno comprato. Si guarda prima di numerarle: fuori dalla griglia un numero non ce l'hanno. */
export function isMine({ structure }: Pick<Plan, 'structure'>, { at, width, depth }: Area): boolean {
  if (at.col < 1 || at.row < 1 || at.col + width - 1 > COLUMNS || at.row + depth - 1 > ROWS) return false
  const mine = structure.lots.map((number) => LOTS[number])
  return Array.from({ length: width * depth }, (_, i) => ({ col: at.col + (i % width), row: at.row + Math.floor(i / width) }))
    .every(({ col, row }) => mine.some((lot) => col >= lot.at.col && col < lot.at.col + lot.width && row >= lot.at.row && row < lot.at.row + lot.depth))
}

/** I modi che occupano la casella: di questi ce ne sta uno solo. Degli altri ne sta uno per modo (CO-44). */
const OCCUPY: readonly string[] = ['floor', 'outdoor', 'passage', 'yard']
function clash(one: Placed, other: Placed): boolean {
  const here = getFurniture(one.model).stands, there = getFurniture(other.model).stands
  // di un muro conta la faccia: nell'angolo di una stanza una casella ne ha due
  if (here === there) return here !== 'wall' || one.place.facing === other.place.facing
  return OCCUPY.includes(here) && OCCUPY.includes(there) && one.model !== 'sidewalk' && other.model !== 'sidewalk'
}
function overlap(a: Area, b: Area): boolean {
  return a.at.floor === b.at.floor && a.at.col < b.at.col + b.width && b.at.col < a.at.col + a.width && a.at.row < b.at.row + b.depth && b.at.row < a.at.row + a.depth
}

/** La riga 4: il primo comprato fra quelli che sono già lì, o i sei posti dei colli. */
function taken({ structure }: Plan, piece: Placed, others: readonly Placed[], cells: readonly number[]): Reason | null {
  const area = areaOf(piece.model, piece.place)
  const there = others.find((other) => overlap(area, areaOf(other.model, other.place)) && clash(piece, other))
  if (there) return { code: 'place.taken', by: named(there) }
  return structure.dockCells.some((cell) => cells.includes(cellNumber(cell))) ? { code: 'place.taken', by: 'dock' } : null
}

/** La riga 5: un pezzo di muro, anche una porta, fra due delle sue caselle. */
const straddles = ({ pieces }: Plan, cells: readonly number[]): boolean =>
  cells.some((cell) => FACINGS.some((side) => cells.includes(cellBeside(cell, side)) && pieces.has(edgeNumber(edgeOf(cell, side)))))
