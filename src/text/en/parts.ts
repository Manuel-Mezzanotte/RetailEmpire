// Gli stessi testi di ../it/parts.ts, in inglese. Se qui ne manca uno il gioco non si costruisce.
import type { parts as italian } from '../it/parts'

export const parts: typeof italian = {
  buttons: {
    cancel: 'Cancel',
    manual: 'Read the manual',
  },
  words: {
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    explain: ({ about }) => `What it means: ${about}`,
    language: 'Language',
    smallWindow: 'This window is too small to play in.',
    widen: 'Make it larger, or switch to full screen.',
  },
}
