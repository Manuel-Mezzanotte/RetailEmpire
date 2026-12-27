// Dal formato 1 al 2, la parte di chi esce senza comprare: quanto valevano le liste (CL-55), e la fotografia del momento (CL-99). In una
// partita di prima non si sa né l'una né l'altra, e si scrive `null`. Non zero: un giorno pieno di rinunce sembrerebbe senza perdite.
import type { Plain } from './plain'

const rowsOf = (list: unknown): readonly Plain[] => list as readonly Plain[]

export const withMoments = (old: Plain): Plain => {
  const money = old.money as Plain
  return {
    ...old,
    money: { ...money, days: rowsOf(money.days).map((day) => ({ ...day, causes: rowsOf(day.causes).map((cause) => ({ ...cause, lost: null, moment: null })) })) },
    people: rowsOf(old.people).map((person) => ({
      ...person,
      visit: person.visit === null ? null : { ...(person.visit as Plain), moment: null },
      gesture: person.gesture !== null && (person.gesture as Plain).kind === 'miss' ? { ...(person.gesture as Plain), price: null } : person.gesture,
    })),
  }
}
