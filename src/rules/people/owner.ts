// Il proprietario (PA-31…38): ce n'è uno solo, e c'è sempre.
import type { PersonState, State } from '../state'

export function ownerOf(state: State): PersonState {
  const owner = state.people.find((person) => person.kind === 'owner')
  if (!owner) throw new Error('nel lotto non c’è il proprietario')
  return owner
}
