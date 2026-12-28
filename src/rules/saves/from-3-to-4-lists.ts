// Dal formato 3 al 4. Davanti a un ripiano non si prenota più un posto (CL-60): di dove va un cliente resta solo il ripiano, e chi ne
// aspettava uno libero ci va, alla sveglia che aveva già.
import type { Plain } from './plain'

const rowsOf = (list: unknown): readonly Plain[] => list as readonly Plain[]

export const withLists = (old: Plain): Plain => ({
  ...old,
  people: rowsOf(old.people).map((person) => ({
    ...person,
    visit: person.visit === null ? null : withoutPlace(person.visit as Plain),
    gesture: person.gesture !== null && (person.gesture as Plain).kind === 'wait' ? null : person.gesture,
  })),
})
function withoutPlace(visit: Plain): Plain {
  if (visit.aim === null) return visit
  const { furniture, shelf, product } = visit.aim as Plain
  return { ...visit, aim: { furniture, shelf, product } }
}
