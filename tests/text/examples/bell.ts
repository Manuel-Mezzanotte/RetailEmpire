// I dati con cui si provano le frasi di src/text/it/bell.ts: almeno un esempio per ogni frase con dei dati, se no il controllo dei tipi si ferma.
import type { bell as texts } from '@/text'
import type { Examples } from '../check'

/** Le 11:24 del giorno 34, che è un sabato (SC-29). */
const HOUR = 60_000, DAY = 1_440_000, now = 33 * DAY + 684_000

export const bell: Examples<typeof texts.it> = {
  words: {
    unread: [{ unread: 3 }],
    others: [{ others: 2 }, { others: 1 }],
    when: [{ since: now - HOUR, now }, { since: now - 5 * DAY, now }, { since: now - 9 * DAY, now }],
    solved: [{ since: now - 3 * HOUR, until: now - 2 * HOUR, now }, { since: now - 2 * DAY, until: now - DAY, now }],
  },
}
