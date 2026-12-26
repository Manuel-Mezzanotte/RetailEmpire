// Gli stessi testi di ../it/saves.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import type { Time } from '../../shared/basics'
import { dayOf } from '../../shared/slots'
import { format } from '../format'
import type { saves as italian } from '../it/saves'

const { money, count, hour, clock, weekday } = format.en
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const moment = (now: Time): string => `day ${count(dayOf(now))}, ${weekday(dayOf(now))} ${hour(now)}`
const date = ({ year, month, day, minutes }: { year: number; month: number; day: number; minutes: number }): string => `${day} ${MONTHS[month]} ${year}, ${clock(minutes)}`

export const saves: typeof italian = {
  menu: {
    words: {
      last: ({ shop, now }) => `${shop}, ${moment(now)}`,
    },
    buttons: { continue: 'Continue', load: 'Load game', looking: 'Finding your games…' },
    refusals: { none: 'You have no games yet.' },
  },
  slots: {
    words: {
      title: 'Load game',
      slot: ({ slot }) => `Slot ${slot}`,
      empty: 'Empty',
      unnamed: ({ now }) => `Day ${count(dayOf(now))}, ${hour(now)}`,
      moment: ({ now }) => `Day ${count(dayOf(now))}, ${weekday(dayOf(now))} ${hour(now)}`,
      date: (at) => date(at),
    },
    buttons: { load: 'Load' },
  },
  state: { words: { saved: 'Saved', waiting: 'Sending', unsynced: 'Waiting to sync' } },
  page: {
    words: {
      last: (at) => `Last saved: ${date(at)}`,
      saveIn: ({ slot }) => `Save in slot ${slot}`,
      name: 'Name',
      stays: 'The site isn’t answering. Your game stays in this browser and goes up next time.',
    },
    buttons: { saveHere: 'Save here', save: 'Save', saving: 'Saving the game…', leave: 'Exit', leaveAnyway: 'Exit anyway' },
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
