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
  notFound: {
    words: { nothingHere: 'This page doesn’t exist.' },
    buttons: { toGame: 'Go to the game' },
  },
}
