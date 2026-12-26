// Gli stessi testi di ../it/saves.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import type { Time } from '../../shared/basics'
import { dayOf } from '../../shared/slots'
import { format } from '../format'
import type { saves as italian } from '../it/saves'

const { money, count, hour, weekday } = format.en
const moment = (now: Time): string => `day ${count(dayOf(now))}, ${weekday(dayOf(now))} ${hour(now)}`

export const saves: typeof italian = {
  menu: {
    words: {
      last: ({ shop, now }) => `${shop}, ${moment(now)}`,
    },
    buttons: { continue: 'Continue', looking: 'Finding your games…' },
    refusals: { none: 'You have no games yet.' },
  },
  load: {
    buttons: { opening: 'Opening the game…' },
    refusals: {
      gone: 'This save is no longer there.',
      convert: 'The new version can’t open this game. It is safe: try again later.',
      newer: 'This game was saved by a newer version. Reload the page.',
    },
  },
  room: {
    words: {
      taken: 'There is already a game in slot 1.',
      game: ({ shop, now, balance }) => `${shop}, ${moment(now)}, ${money(balance)}`,
      back: ({ now }) => `You go back to ${moment(now)}.`,
      lost: ({ name, shop, now, balance }) => `You lose ${name && `“${name}”, `}${shop}, ${moment(now)}, ${money(balance)}.`,
    },
    buttons: {
      keepIn: ({ slot }) => `Keep it in slot ${slot}`,
      keeping: 'Keeping the game…',
      replace: 'Replace it',
      goBack: ({ now }) => `Go back to day ${count(dayOf(now))}, ${hour(now)}`,
    },
    refusals: { notKept: 'I can’t keep that game right now. Try again in a moment.' },
  },
}
