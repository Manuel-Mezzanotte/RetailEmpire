// L'orario del negozio finto: quando apre, quando chiude, e fino a quando vale ciò che c'è adesso (PA-57, PA-61, PA-62).
import { DAY, minutes } from '../../catalog'
import type { Time } from '../../shared/basics'
import type { Opening } from '../../shared/commands'

export type Week = readonly (readonly Opening[])[]

/** Dalle 08:00 alle 20:00, come propone una partita nuova (PA-59). */
export const ALL_DAY: readonly Opening[] = [{ from: 480, to: 1_200 }]
export const WEEK: Week = [ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY, ALL_DAY]

/** Le fasce da ieri a fra una settimana, in ordine. Due che si toccano a mezzanotte sono un'apertura sola (PA-58). */
function openings(week: Week, now: Time): readonly { readonly from: Time; readonly to: Time }[] {
  const today = Math.floor(now / DAY), found: { from: Time; to: Time }[] = []
  for (let day = today - 1; day <= today + 7; day++) {
    for (const { from, to } of week[(day + 7) % 7]) {
      const last = found.at(-1), begins = day * DAY + minutes(from), ends = day * DAY + minutes(to)
      if (last?.to === begins) last.to = ends
      else found.push({ from: begins, to: ends })
    }
  }
  return found
}
export const isInHours = (week: Week, now: Time): boolean => openings(week, now).some(({ from, to }) => from <= now && now < to)
/** Il prossimo inizio di fascia, e la prossima fine: `null` se non c'è (PA-63). */
export const nextOpening = (week: Week, now: Time): Time | null => openings(week, now).find(({ from }) => from > now)?.from ?? null
export function nextClosing(week: Week, now: Time): Time | null {
  const all = openings(week, now), isAlways = week.every((day) => day.length === 1 && day[0].from === 0 && day[0].to === 1_440)
  return isAlways ? null : all.find(({ to }) => to > now)?.to ?? null
}
