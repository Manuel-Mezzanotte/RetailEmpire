// In quale stanza va un arredo (CO-45): si ricava dal catalogo, dalla prima riga che va bene.
import { getFurniture } from '../../catalog'
import type { CatalogId, Facing, Place } from '../../shared/basics'
import type { Reasons } from '../../shared/reasons'
import { isStorage } from '../goods/storage'
import { cellBeside, opposite } from '../plan/cells'
import { roomUse, type Plan } from '../plan/plan'

export type Room = Reasons['place.wrongRoom']['needs']
/** Dove va un arredo; `dockClear` è solo il motivo di chi lo mette davanti allo scarico (CO-36). */
export type OwnRoom = Exclude<Room, 'dockClear'>

/** Hanno posti per i colli e stanno fermi: vanno dove arriva la merce, come gli arredi da deposito. */
const FOR_CRATES: readonly CatalogId[] = ['case-labeling-station', 'sorting-bench']

export function roomFor(id: CatalogId, floor: number): OwnRoom {
  const model = getFurniture(id)
  if (id === 'loading-bay') return 'dockWall'
  if (model.stands === 'outdoor' || model.stands === 'yard') return 'outside'
  if (isStorage(model) || FOR_CRATES.includes(id)) return 'backGround'
  if (id === 'freight-elevator' && floor > 0) return 'inside'
  if (model.category === 'stockroom') return 'back'
  return model.customers === 'none' ? 'inside' : 'sales'
}

/** Che stanza ci vuole, se una casella sta in quella sbagliata; `null` se vanno bene tutte. */
export function wrongRoom(plan: Plan, model: CatalogId, place: Place, cells: readonly number[]): Room | null {
  const needs = roomFor(model, place.floor), uses = cells.map((cell) => roomUse(plan, cell))
  const all = (...fit: readonly typeof uses[number][]): Room | null => (uses.every((use) => fit.includes(use)) ? null : needs)
  switch (needs) {
    case 'sales': return all('sales')
    case 'back': return all('back')
    case 'backGround': return place.floor > 0 ? needs : all('back')
    case 'inside': return all('sales', 'back')
    // CO-36: lo scarico resta sgombro
    case 'outside': return uses.includes('dock') ? 'dockClear' : all('outside')
    // una baia sta dentro lo scarico, con tutto il retro contro il muro di un retro
    default: return all('dock') ?? (againstBack(plan, place.facing, cells) ? null : needs)
  }
}
function againstBack(plan: Plan, facing: Facing, cells: readonly number[]): boolean {
  return cells.every((cell) => { const behind = cellBeside(cell, opposite(facing)); return cells.includes(behind) || roomUse(plan, behind) === 'back' })
}
