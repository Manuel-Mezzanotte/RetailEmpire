// La campana: la finestrella degli avvisi (SC-124) e la riga che passa quando ne arriva uno (SC-129). Che cosa dice un avviso: notices.ts.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import type { Time } from '../../shared/basics'
import { dayOf } from '../../shared/slots'
import { format, plural } from '../format'
import type { Topic } from '../sentences'

const { count, hour, weekday } = format.it
/** «18:07»; di un altro giorno «lunedì 09:00». Dopo una settimana non si capirebbe quale lunedì, e si dice il numero del giorno. */
function when(at: Time, now: Time): string {
  const day = dayOf(at), ago = dayOf(now) - day
  return ago === 0 ? hour(at) : `${ago < 7 ? weekday(day) : `giorno ${count(day)},`} ${hour(at)}`
}

export const bell = {
  buttons: {
    toFix: 'Da sistemare',
    // gli ultimi sette giorni (SC-124)
    week: 'Tutti',
    // una versione nuova del gioco (SC-128)
    reload: 'Ricarica',
  },
  words: {
    notices: 'Avvisi',
    show: 'Quali avvisi',
    toKnow: 'Da sapere',
    unread: ({ unread }: { unread: number }) => `Avvisi: ${count(unread)} da leggere`,
    urgent: 'Urgente',
    warning: 'Attenzione',
    news: 'Informazione',
    none: 'Nessun avviso.',
    others: ({ others }: { others: number }) => plural(others, 'e 1 altro', `e altri ${count(others)}`),
    when: ({ since, now }: { since: Time; now: Time }) => when(since, now),
    // «18:00–18:20» (SC-E4)
    solved: ({ since, until, now }: { since: Time; until: Time; now: Time }) =>
      dayOf(since) === dayOf(until) ? `${when(since, now)}–${hour(until)}` : `${when(since, now)} – ${weekday(dayOf(until))} ${hour(until)}`,
  },
} satisfies Topic
