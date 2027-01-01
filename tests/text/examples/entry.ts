// I dati con cui si provano le frasi di src/text/it/entry.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { entry as texts } from '@/text'
import type { Examples } from '../check'

export const entry: Examples<typeof texts.it> = {
  account: { refusals: { tooManyAttempts: [{ minutes: 1 }, { minutes: 15 }] } },
  newGame: { words: { taken: [{ color: 'Verde' }] }, refusals: { notOnSign: [{ signs: '@' }, { signs: '@ # € ❤️ 👍🏽' }] } },
  settings: { words: { turnOff: [{ name: 'Passi' }], turnOn: [{ name: 'Scaffali e lavori' }] } },
}
