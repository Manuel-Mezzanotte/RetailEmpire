// Per le prove: un cliente già in negozio, con la visita scritta a mano.
import type { State } from '../../src/rules'
import { enter } from '../../src/rules/people/people'
import type { PersonState, VisitState } from '../../src/rules/state'
import { cellNumber } from '../../src/shared/basics'
import { at } from './shop'

export function come(state: State, visit: Partial<VisitState> = {}): PersonState {
  const whole: VisitState = { group: 0, day: 1, list: [], taken: [], aim: null, leaving: false, ...visit }
  return enter(state, { kind: 'customer', look: 0, wardrobe: 1, cell: cellNumber(at(8, 8)), facing: 0, visit: whole })
}
