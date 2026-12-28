// Dal formato 3 al 4. Davanti a un ripiano non si prenota più un posto (CL-60): di dove va un cliente resta solo il ripiano, e chi ne
// aspettava uno libero ci va, alla sveglia che aveva già.
//
// Gli incarichi hanno una lista (PA-128). Prima ognuno ne aveva uno solo, quello in corso: resta così, e la merce che ha in mano chi porta
// qualcosa è per lui, tranne se la sta rimettendo a posto.
import type { Plain } from './plain'

const rowsOf = (list: unknown): readonly Plain[] => list as readonly Plain[]

export const withLists = (old: Plain): Plain => ({
  ...old,
  tasks: rowsOf(old.tasks).map((task) => ({ ...task, carries: isCarrying(old, task) })),
  people: rowsOf(old.people).map((person) => ({
    ...person,
    visit: person.visit === null ? null : withoutPlace(person.visit as Plain),
    gesture: person.gesture !== null && (person.gesture as Plain).kind === 'wait' ? null : person.gesture,
  })),
})
function isCarrying(old: Plain, { who, work, trip }: Plain): boolean {
  const goods = rowsOf(rowsOf(old.people).find(({ id }) => id === who)?.goods ?? [])
  return trip !== null && goods.length > 0 && (work as Plain).kind !== 'putBack'
}
function withoutPlace(visit: Plain): Plain {
  if (visit.aim === null) return visit
  const { furniture, shelf, product } = visit.aim as Plain
  return { ...visit, aim: { furniture, shelf, product } }
}
