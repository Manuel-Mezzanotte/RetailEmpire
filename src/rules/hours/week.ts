// L'orario della settimana (PA-57, PA-58): quando comincia e quando finisce una fascia. Le ore sono in minuti dalle 00:00 del giorno, come nel
// comando; qui si contano in tempo di gioco, dalle 00:00 del lunedì.
import { DAY, HOURS_EVERY, MOST_OPENINGS, WEEK_DAYS, minutes } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { Opening } from '../../shared/commands'

export type Week = readonly (readonly Opening[])[]
const WEEK: Time = WEEK_DAYS * DAY

/** Sette giorni; in ognuno al massimo tre fasce, in ordine, all'ora o alla mezz'ora, che non si toccano. 24 ore sono una fascia sola, 0–1440. */
export function isWeek(week: Week): boolean {
  const isTime = (at: number): boolean => at >= 0 && minutes(at) <= DAY && at % HOURS_EVERY === 0
  return week.length === WEEK_DAYS && week.every((day) => day.length <= MOST_OPENINGS && day.every(({ from, to }, index) =>
    isTime(from) && isTime(to) && from < to && (index === 0 || day[index - 1].to < from)))
}

/** Tutte le fasce, dal lunedì. Quella che finisce alle 24:00 della domenica finisce dove la settimana ricomincia. */
const spansOf = (week: Week): { from: Time; to: Time }[] =>
  week.flatMap((day, index) => day.map(({ from, to }) => ({ from: index * DAY + minutes(from), to: index * DAY + minutes(to) })))

/** Se a quell'ora una fascia è già cominciata e non è ancora finita. */
export const isWithin = (week: Week, at: Time): boolean => spansOf(week).some(({ from, to }) => from <= at % WEEK && at % WEEK < to)

/** Il prossimo inizio, dopo quell'istante; `null` se non ce n'è (PA-63). Dove una fascia ne continua un'altra, alle 24:00, non comincia niente (PA-58). */
export function nextStart(week: Week, after: Time): Time | null {
  const spans = spansOf(week)
  return nextOf(spans.map(({ from }) => from).filter((at) => !spans.some(({ to }) => to % WEEK === at)), after)
}
/** La prossima fine, dopo quell'istante; `null` se non ce n'è: aperto 24 ore su 24, o mai. */
export function nextEnd(week: Week, after: Time): Time | null {
  const spans = spansOf(week)
  return nextOf(spans.map(({ to }) => to % WEEK).filter((at) => !spans.some(({ from }) => from === at)), after)
}
/** `moments`: istanti della settimana, che tornano ogni sette giorni. */
function nextOf(moments: readonly Time[], after: Time): Time | null {
  if (moments.length === 0) return null
  const monday = after - (after % WEEK)
  return Math.min(...moments.map((at) => (monday + at > after ? monday + at : monday + WEEK + at)))
}
