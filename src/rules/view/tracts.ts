// Che cosa sta facendo una persona, detto alla vista (docs/tecnica/formati.md, 4). Si ricava sempre da ciò che è scritto su di lei:
// così lo stesso tratto parte in un messaggio, o in uno stato completo chiesto a metà.
import { cellCenter, cellFrom } from '../../shared/basics'
import { ACTION, NONE, NO_SHELF } from '../../shared/frame'
import { beside } from '../beside'
import { SIDES } from '../plan/cells'
import type { PersonState, State } from '../state'
import type { Tract } from './news'

/** `atOnce`: «subito», per chi viene spostato da una posa (CO-124). Conta solo appena succede: in uno stato completo non si sa e non serve. */
export function tractOf(state: State, person: PersonState, atOnce = false): Tract {
  const here = cellFrom(person.cell)
  const to = cellCenter(here)
  const common = { who: beside(state).people.of(person.id), atOnce, floor: here.floor, cart: null, furniture: NONE, shelf: NO_SHELF, units: 0 }
  if (person.from !== null && person.wake !== null) {
    const from = cellCenter(cellFrom(person.from))
    return { ...common, action: ACTION.walk, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start: person.since, end: person.wake }
  }
  // fermo: l'arrivo è il punto verso cui guarda. Quanto ci resta non si sa: finisce quando comincia il tratto dopo
  const ahead = SIDES[person.facing]
  return {
    ...common, action: ACTION.idle, fromX: to.x, fromZ: to.z, toX: to.x + ahead.col, toZ: to.z + ahead.row, start: person.since, end: person.since,
  }
}
