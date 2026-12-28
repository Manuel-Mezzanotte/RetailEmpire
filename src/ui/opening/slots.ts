// Le fasce di un giorno (PA-58): quali ore si possono scegliere senza che due si tocchino o si accavallino. Così ciò che si manda alle regole
// va sempre bene, e non c'è mai un orario da rifiutare.
import { FIRST_HOURS, HOURS_EVERY, MOST_OPENINGS } from '@/catalog'
import type { Opening } from '@/shared/commands'

/** Le fasce di un giorno, in minuti dalle 00:00, dalla prima. */
export type Slots = readonly Opening[]
export type Week = readonly Slots[]
/** Come si può tenere un giorno (SC-135). */
export type Kind = 'closed' | 'slots' | 'always'

/** Le 24:00. */
const MIDNIGHT = 1_440
export const ALWAYS: Slots = [{ from: 0, to: MIDNIGHT }]
/** Una fascia aggiunta comincia, se c'è posto, due ore dopo quella di prima, e ne dura cinque: è la pausa di chi chiude a pranzo. */
const PAUSE = 120, LASTS = 300

export const kindOf = (slots: Slots): Kind => (slots.length === 0 ? 'closed' : slots.length === 1 && slots[0].from === 0 && slots[0].to === MIDNIGHT ? 'always' : 'slots')

const every = (first: number, last: number): number[] => Array.from({ length: Math.max(0, Math.floor((last - first) / HOURS_EVERY) + 1) }, (_, i) => first + i * HOURS_EVERY)
/** Fra che ore può stare la fascia numero `i`: fino a mezz'ora dalle vicine. */
const roomOf = (slots: Slots, i: number): readonly [first: number, last: number] => [i === 0 ? 0 : slots[i - 1].to + HOURS_EVERY, i >= slots.length - 1 ? MIDNIGHT : slots[i + 1].from - HOURS_EVERY]
export const startsOf = (slots: Slots, i: number): readonly number[] => every(roomOf(slots, i)[0], slots[i].to - HOURS_EVERY)
export const endsOf = (slots: Slots, i: number): readonly number[] => every(slots[i].from + HOURS_EVERY, roomOf(slots, i)[1])

/** Le stesse con una in più: dopo l'ultima, o nel primo buco che la tiene. `null` se sono già tre, o se posto non ce n'è. */
export function withOneMore(slots: Slots): Slots | null {
  if (slots.length >= MOST_OPENINGS) return null
  for (let i = slots.length; i >= 0; i--) {
    const first = i === 0 ? 0 : slots[i - 1].to + HOURS_EVERY, last = i === slots.length ? MIDNIGHT : slots[i].from - HOURS_EVERY
    if (last - first < HOURS_EVERY) continue
    const from = i === 0 ? Math.max(first, last - LASTS) : Math.min(first - HOURS_EVERY + PAUSE, last - HOURS_EVERY)
    return slots.toSpliced(i, 0, { from: Math.max(first, from), to: Math.min(from + LASTS, last) })
  }
  return null
}

/** Le fasce da cui si comincia in un giorno che non ne ha: quelle del primo giorno che ne ha, o quelle proposte a una partita nuova (PA-59). */
export const slotsToStart = (week: Week): Slots => week.find((slots) => kindOf(slots) === 'slots') ?? [FIRST_HOURS]
