// La scheda dello scarico (SC-59): i suoi sei posti, e quanto ne resta in magazzino.
import { getGoods } from '../../catalog'
import type { DockPage } from '../../shared/pages/dock'
import type { Saying } from '../../shared/pages/saying'
import { crateLooks } from '../goods/last-bags'
import { cratesAboard } from '../goods/truck'
import { ownerOf } from '../people/owner'
import type { State } from '../state'
import { underway } from '../tasks/list'
import { whyNotGive } from '../tasks/tasks'
import { HIDDEN } from './parts'
import { spaceLeft } from './stockroom'

export function dock(state: State): DockPage {
  const coming = underway(state).some(({ work }) => work.kind === 'store')
  return {
    page: 'dock', at: state.now, says: saying(state), coming, room: spaceLeft(state),
    crates: crateLooks(state).map((spot) => spot && { product: spot.product, units: spot.units, holds: getGoods(spot.product).crate }),
    // se la sta già portando, al posto del pulsante c'è la riga che lo dice (SC-57)
    can: { store: coming ? HIDDEN : whyNotGive(state, ownerOf(state), { kind: 'store' }), move: HIDDEN },
  }
}

/** SC-56: prima ciò che è rimasto sul camion, che è il problema più grosso. */
function saying(state: State): Saying {
  const aboard = cratesAboard(state), looks = crateLooks(state), crates = looks.filter((spot) => spot !== null).length
  if (aboard > 0) return { code: 'dock.holding', crates: aboard }
  if (crates === looks.length) return { code: 'dock.full' }
  return crates > 0 ? { code: 'dock.crates', crates } : { code: 'dock.empty' }
}
