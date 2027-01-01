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
  late: {
    words: {
      missing: ({ now }) => `Your game from ${moment(now)}, isn’t on the site yet.`,
      sending: 'Sending it now.',
      which: ({ n, all }) => `${count(n)} of ${count(all)}`,
      missingAll: ({ copies }) => `${count(copies)} saves aren’t on the site yet.`,
      stays: 'The save stays in this browser and goes up when you sign back in.',
      stayAll: 'The saves stay in this browser and go up when you sign back in.',
      elsewhere: 'You’re playing in another window or on another computer right now. Leave it there and try again: until then the save stays in this browser.',
    },
    buttons: { toMenu: 'Go to menu' },
  },
  apart: {
    words: {
      differs: 'There is a different save on the site.',
      erased: ({ slot }) => `Slot ${slot} was deleted, but this browser still has a save from it.`,
      here: 'In this browser',
      there: 'On the site',
      ahead: 'Further ahead',
      keptIn: ({ slot }) => `If you keep it, it goes in slot ${slot}. If not, you lose it.`,
      lostIfNot: 'If you don’t keep it, you lose it.',
      where: 'Where do you want to keep it?',
      reopening: 'The game starts again from the save on the site.',
    },
    buttons: { useTheirs: 'Use the site’s', keep: 'Keep this save', putBack: 'Put it back', drop: 'Let it go' },
  },
  window: {
    words: {
      elsewhere: 'The game is open in another window.',
      savedAt: ({ minutes }) => `Last saved at ${clock(minutes)}.`,
      moved: 'The game continues in another window.',
      choose: 'If you resume it here, you start from the latest save made there, and you lose this one.',
    },
    buttons: { here: 'Continue here', resume: 'Resume it here' },
  },
  access: {
    words: { over: 'You need to sign in again to save.', stays: 'The save stays in this browser and is sent when you’re back in.' },
    buttons: { toSignIn: 'Back to sign-in' },
    refusals: { another: ({ username }) => `This game belongs to the account ${username}: sign in with that one.` },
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
  erase: {
    words: {
      slot: ({ slot }) => `Delete slot ${slot}`,
      question: ({ copies }) => (copies === 1 ? 'Delete this game?' : `Delete ${count(copies)} saves?`),
      forGood: 'You can’t undo this.',
    },
    buttons: { erase: ({ copies }) => (copies === 1 ? 'Delete' : `Delete ${count(copies)} saves`), erasing: 'Deleting…' },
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
