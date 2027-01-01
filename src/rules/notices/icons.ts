// L'icona sopra un arredo con un problema (AS-103). Si guarda insieme agli avvisi, così compare e sparisce con il suo (SC-132). Alla vista si
// dice solo quando cambia.
import type { CatalogId, Id } from '../../shared/basics'
import type { Snapshot } from '../../shared/snapshot'
import { beside } from '../beside'
import { isUnserved } from '../checkout/serve'
import { holdsBags } from '../plan/kinds'
import type { FurnitureState, State } from '../state'
import { tell } from '../view/news'
import { bagsIn, displaysOf, finishedOf, isParcel } from './troubles'

/** Quale icona, e il ripiano se manca la merce. */
export type Icon = Pick<Snapshot['furniture'][number], 'icon' | 'shelf'>
export const NO_ICON: Icon = { icon: null }

/** Gli arredi che ne hanno una adesso. */
export function iconsOf(state: State, finished = finishedOf(state)): ReadonlyMap<Id, Icon> {
  const icons = new Map<Id, Icon>()
  for (const { id, shelves } of displaysOf(state)) {
    const empty = shelves.findIndex(({ label }) => label !== null && finished.has(label))
    if (empty >= 0) icons.set(id, { icon: 'empty', shelf: empty + 1 })
  }
  for (const piece of state.furniture) {
    if (isParcel(piece)) icons.set(piece.id, { icon: 'build' })
    else if (hasNoBags(piece)) icons.set(piece.id, { icon: 'empty', shelf: piece.shelves.findIndex(({ units }) => units === 0) + 1 })
    else if (isUnserved(state, piece)) icons.set(piece.id, { icon: 'unserved' })
  }
  return icons
}
/** Senza nemmeno una busta la cassa è ferma (CL-160). */
const hasNoBags = (piece: FurnitureState): boolean => piece.state === 'ready' && holdsBags(piece.model) && bagsIn(piece) === 0

/** Le icone cambiate da quando la vista ne ha saputo qualcosa. Quella di un arredo che non c'è più se n'è già andata con lui. */
export function showIcons(state: State, finished: ReadonlySet<CatalogId>): void {
  const side = beside(state), before = side.icons ?? new Map<Id, Icon>(), now = iconsOf(state, finished)
  for (const { id } of state.furniture) {
    const was = before.get(id) ?? NO_ICON, is = now.get(id) ?? NO_ICON
    if (was.icon !== is.icon || was.shelf !== is.shelf) tell(state, { is: 'icon', at: state.now, furniture: side.furniture.of(id), ...is })
  }
  side.icons = now
}
