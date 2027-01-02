// La sveglia di un cliente (docs/tecnica/regole.md, 10): ha finito un passo o un gesto, o è ora di riprovare. Che cosa fa dopo si decide ogni
// volta da capo, da dove sta e da ciò che gli resta della lista.
import { leave } from '../people/people'
import { planOf, roomUse } from '../plan/plan'
import { wayOutFrom } from '../plan/street'
import type { PersonState, State } from '../state'
import { stepOn } from '../walk/walk'
import { finishLooking, isBrowsing } from './browse'
import { finishLending, isLending, runsErrand } from './lend'
import { remember } from './memory'
import { finishShopping, goShopping } from './shopping'
import { visitOf } from './visit'

export function customerWakes(state: State, person: PersonState): void {
  const { gesture } = person
  person.from = null
  person.since = state.now
  person.gesture = null
  const party = person.visit?.party
  if (party) {
    const isOutside = roomUse(planOf(state), person.cell) === 'outside'
    if (!isOutside) party.entered ??= state.now
    // chi torna fuori a prendere un carrello poi rientra: vale l'ultima volta che esce
    party.out = isOutside && party.entered !== null ? party.out ?? state.now : null
  }
  if (gesture?.kind === 'pick' || gesture?.kind === 'miss') finishShopping(state, person, gesture)
  if (gesture && isBrowsing(gesture)) finishLooking(person, gesture)
  if (gesture && isLending(gesture)) finishLending(state, person)
  if (visitOf(person).leaving) walkHome(state, person)
  else goShopping(state, person)
}

/** Un passo verso la strada; arrivato, sparisce (CO-51). Chi ha un carrello prima lo riporta (CL-70). La casella si cerca a ogni passo: se la pianta è cambiata può essere un'altra (CO-53). */
function walkHome(state: State, person: PersonState): void {
  if (runsErrand(state, person)) return
  person.goal = wayOutFrom(planOf(state), person.cell, person.heading)
  if (stepOn(state, person)) return
  remember(state, person)
  leave(state, person)
}
