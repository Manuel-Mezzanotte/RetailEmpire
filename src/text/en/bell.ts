// Gli stessi testi di ../it/bell.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import type { Time } from '../../shared/basics'
import { dayOf } from '../../shared/slots'
import { format, plural } from '../format'
import type { bell as italian } from '../it/bell'

const { count, hour, weekday } = format.en
function when(at: Time, now: Time): string {
  const day = dayOf(at), ago = dayOf(now) - day
  return ago === 0 ? hour(at) : `${ago < 7 ? weekday(day) : `day ${count(day)},`} ${hour(at)}`
}

export const bell: typeof italian = {
  buttons: {
    toFix: 'Show: still open',
    week: 'Show: last 7 days',
  },
  words: {
    notices: 'Notices',
    unread: ({ unread }) => `Notices: ${count(unread)} unread`,
    urgent: 'Urgent',
    warning: 'Warning',
    news: 'Information',
    allGood: 'All good.',
    others: ({ others }) => plural(others, 'and 1 more', `and ${count(others)} more`),
    when: ({ since, now }) => when(since, now),
    solved: ({ since, until, now }) =>
      dayOf(since) === dayOf(until) ? `${when(since, now)}–${hour(until)}` : `${when(since, now)} – ${weekday(dayOf(until))} ${hour(until)}`,
  },
}
