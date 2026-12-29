// Gli stessi testi di ../it/entry.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import { plural } from '../format'
import type { entry as italian } from '../it/entry'

export const entry: typeof italian = {
  account: {
    words: {
      email: 'Email',
      username: 'Username',
      password: 'Password',
      again: 'Confirm password',
      who: 'Username or email',
      checkTwice: 'Check your email and password carefully: for now they can’t be changed or recovered.',
    },
    buttons: {
      signUp: 'Sign up',
      signingUp: 'Creating your account…',
      haveAccount: 'I already have an account',
      signIn: 'Sign in',
      signingIn: 'Signing in…',
      createAccount: 'Create an account',
      signOut: 'Sign out',
      signingOut: 'Signing out…',
    },
    refusals: {
      usernameTaken: 'This username is already taken. Choose another one.',
      emailTaken: 'There’s already an account with this email. Sign in, or use another one.',
      usernameMalformed: 'Use 3 to 20 characters: letters, numbers, - and _. Start with a letter.',
      emailMalformed: 'Check your email: it looks misspelled.',
      passwordLength: 'Your password needs 8 to 64 characters.',
      passwordSameAsName: 'Choose a password that isn’t your username or email.',
      passwordsDiffer: 'The two passwords don’t match.',
      wrongCredentials: 'Incorrect username, email or password.',
      tooManyAttempts: ({ minutes }) => `Too many attempts. Try again in ${minutes} ${plural(minutes, 'minute', 'minutes')}.`,
    },
  },
  menu: {
    buttons: { newGame: 'New game' },
  },
  newGame: {
    words: {
      title: 'New game',
      name: 'Store name',
      symbol: 'Symbol',
      main: 'Main',
      second: 'Secondary',
      avatar: 'Avatar',
      female: 'Female',
      male: 'Male',
      forGood: 'You can’t change the name, symbol or avatar later.',
      sign: 'Your store sign',
      taken: ({ color }) => `${color}, already used in the other row`,
      symbols: {
        basket: 'Basket', cart: 'Cart', apple: 'Apple', carrot: 'Carrot', bread: 'Bread', bottle: 'Bottle',
        leaf: 'Leaf', sun: 'Sun', star: 'Star', house: 'House', crown: 'Crown', check: 'Check mark',
      },
      colors: { 24: 'Green', 25: 'Orange', 26: 'Blue', 27: 'Raspberry', 28: 'Purple', 29: 'Dark green' },
    },
    buttons: {
      toMenu: 'Menu',
      create: 'Create game',
      creating: 'Creating the game…',
    },
    refusals: {
      nameMalformed: 'Use 2 to 24 characters, with at least one letter or number.',
      notOnSign: ({ signs }) => `The sign can’t show: ${signs}`,
    },
  },
  loading: {
    words: {
      download: 'Downloading the models',
      prepare: 'Getting the store ready',
      noDownload: 'The models can’t be downloaded.',
      noPrepare: 'The store can’t be opened.',
      stopped: 'The store has stopped.',
    },
    buttons: { toMenu: 'Back to the menu' },
  },
  cannotPlay: {
    words: {
      touch: 'Play from a computer, with a mouse and keyboard.',
      browser: 'This browser can’t show the store.',
      another: 'Update it, or try another one.',
    },
  },
  settings: {
    words: {
      pages: 'Pages',
      game: 'Game',
      sounds: 'Sounds',
      turnOff: ({ name }) => `Mute: ${name}`,
      turnOn: ({ name }) => `Unmute: ${name}`,
    },
    buttons: { firstVolumes: 'Default volumes', allOff: 'Mute all' },
    names: { words: { all: 'Master', notices: 'Notices', tills: 'Checkouts', door: 'Door', steps: 'Footsteps', work: 'Shelves and work', outside: 'Outside', clicks: 'Buttons' } },
    what: {
      words: {
        all: 'Everything together',
        notices: 'A problem, a new level',
        tills: 'The scanner and each sale',
        door: 'People coming in, opening and closing',
        steps: 'People walking nearby',
        work: 'Goods, crates, fridges and assembly',
        outside: 'The truck',
        clicks: 'Clicks and the tablet',
      },
    },
  },
  notFound: {
    words: { nothingHere: 'This page doesn’t exist.' },
    buttons: { toGame: 'Go to the game' },
  },
}
