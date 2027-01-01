// Le fasce di un giorno (PA-58): quali ore si possono scegliere senza che due si tocchino o si accavallino. Così ciò che si manda alle regole
// va sempre bene, e non c'è mai un orario da rifiutare.
import { FIRST_HOURS, HOURS_EVERY, MOST_OPENINGS } from '@/catalog'
import type { Time } from '@/shared/basics'
import type { Opening } from '@/shared/commands'

/** Le fasce di un giorno, in minuti dalle 00:00, dalla prima. */
export type Slots = readonly Opening[]
export type Week = readonly Slots[]
/** Come si può tenere un giorno (SC-135). */
export type Kind = 'closed' | 'slots' | 'always'

/** Le 24:00. */
export const MIDNIGHT = 1_440
/** Un minuto di `Time`. */
export const MINUTE = 1_000
/** Quanti minuti sono passati dalle 00:00 di quel giorno. */
export const minuteOf = (time: Time): number => Math.floor(time / MINUTE) % MIDNIGHT
export const ALWAYS: Slots = [{ from: 0, to: MIDNIGHT }]
/** Una chiusura aggiunta è la pausa del pranzo, dalle 13 alle 15, se prima e dopo si resta aperti almeno un'ora; se no sta in mezzo alla fascia. */
const LUNCH: Opening = { from: 780, to: 900 }, AROUND = 60

export const kindOf = (slots: Slots): Kind => (slots.length === 0 ? 'closed' : slots.length === 1 && slots[0].from === 0 && slots[0].to === MIDNIGHT ? 'always' : 'slots')
/** Quanti minuti si resta aperti. */
export const openFor = (slots: Slots): number => slots.reduce((sum, { from, to }) => sum + to - from, 0)

const every = (first: number, last: number): number[] => Array.from({ length: Math.max(0, Math.floor((last - first) / HOURS_EVERY) + 1) }, (_, i) => first + i * HOURS_EVERY)
/** Fra che ore può stare la fascia numero `i`: fino a mezz'ora dalle vicine. */
const roomOf = (slots: Slots, i: number): readonly [first: number, last: number] => [i === 0 ? 0 : slots[i - 1].to + HOURS_EVERY, i >= slots.length - 1 ? MIDNIGHT : slots[i + 1].from - HOURS_EVERY]
export const startsOf = (slots: Slots, i: number): readonly number[] => every(roomOf(slots, i)[0], slots[i].to - HOURS_EVERY)
export const endsOf = (slots: Slots, i: number): readonly number[] => every(slots[i].from + HOURS_EVERY, roomOf(slots, i)[1])

/** L'inizio o la fine di una fascia. */
export type Side = 'from' | 'to'
/** Le stesse fasce con un'ora portata lì, o alla più vicina che va bene. */
export function withTime(slots: Slots, i: number, side: Side, time: number): Slots {
  const all = side === 'from' ? startsOf(slots, i) : endsOf(slots, i), near = Math.round(time / HOURS_EVERY) * HOURS_EVERY
  return slots.with(i, { ...slots[i], [side]: Math.min(Math.max(near, all[0]), all.at(-1) ?? near) })
}

/** Le stesse con una chiusura in mezzo alla fascia più lunga, che diventa due. `null` se le fasce sono già tre, o se sono tutte troppo corte. */
export function withClosure(slots: Slots): Slots | null {
  if (slots.length === 0 || slots.length >= MOST_OPENINGS) return null
  const longest = Math.max(...slots.map(({ from, to }) => to - from)), i = slots.findIndex(({ from, to }) => to - from === longest), { from, to } = slots[i]
  // mezz'ora aperti, mezz'ora chiusi, mezz'ora aperti: meno di così non ci sta
  if (longest < 3 * HOURS_EVERY) return null
  const isLunch = from + AROUND <= LUNCH.from && LUNCH.to + AROUND <= to
  // un terzo della fascia, fino a due ore
  const lasts = Math.min(LUNCH.to - LUNCH.from, Math.floor(longest / 3 / HOURS_EVERY) * HOURS_EVERY)
  const start = isLunch ? LUNCH.from : from + Math.floor((longest - lasts) / 2 / HOURS_EVERY) * HOURS_EVERY
  return slots.toSpliced(i, 1, { from, to: start }, { from: start + lasts, to })
}
/** Le stesse senza la chiusura prima della fascia numero `i`: le due intorno diventano una. */
export const withoutClosure = (slots: Slots, i: number): Slots => slots.toSpliced(i - 1, 2, { from: slots[i - 1].from, to: slots[i].to })

/** Le fasce da cui si comincia in un giorno che non ne ha: quelle del primo giorno che ne ha, o quelle proposte a una partita nuova (PA-59). */
export const slotsToStart = (week: Week): Slots => week.find((slots) => kindOf(slots) === 'slots') ?? [FIRST_HOURS]

/** Dove si scrivono delle ore vicine fra loro: ognuna sul suo punto, spostata solo quanto serve perché fra due ce ne siano `least`. `edge`: quanto stanno lontane dai due capi del giorno. */
export function apart(times: readonly number[], least: number, edge: number): readonly number[] {
  const places: number[] = []
  for (const time of times) places.push(Math.max(time, edge, (places.at(-1) ?? -least) + least))
  for (let i = places.length - 1; i >= 0; i--) places[i] = Math.min(places[i], i === places.length - 1 ? MIDNIGHT - edge : places[i + 1] - least)
  return places
}
