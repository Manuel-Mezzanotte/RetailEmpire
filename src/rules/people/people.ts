// Chi è nel lotto: entrare e uscire (docs/tecnica/regole.md, 3).
import { beside } from '../beside'
import { newId, type PersonState, type State } from '../state'
import { personLook } from '../view/looks'
import { show, tell } from '../view/news'

export type Newcomer = Pick<PersonState, 'kind' | 'look' | 'wardrobe' | 'cell' | 'facing'> & Partial<Pick<PersonState, 'visit'>>

export function enter(state: State, newcomer: Newcomer): PersonState {
  const { people: slots } = beside(state)         // prima di metterla in elenco: i posti di chi c'è già si danno in ordine di id
  const person: PersonState = {
    id: newId(state), visit: null, ...newcomer, from: null, since: state.now, heading: null, goal: null, gesture: null, goods: [], wake: null, order: 0,
  }
  state.people.push(person)
  tell(state, { is: 'enter', at: state.now, who: slots.take(person.id), person: personLook(state, person) })
  show(state, person)
  return person
}

export function leave(state: State, person: PersonState): void {
  state.people.splice(state.people.indexOf(person), 1)
  person.wake = null                              // la sua sveglia, se è ancora in coda, non vale più
  tell(state, { is: 'leave', at: state.now, who: beside(state).people.leave(person.id) })
}
