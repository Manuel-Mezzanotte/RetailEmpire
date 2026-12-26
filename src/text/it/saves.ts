// Le partite salvate: «Continua», che cosa si legge di una copia, la domanda su quella che si perde.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import type { Cents, Time } from '../../shared/basics'
import { dayOf } from '../../shared/slots'
import { format } from '../format'
import type { Topic } from '../sentences'

const { money, count, hour, weekday } = format.it
const moment = (now: Time): string => `giorno ${count(dayOf(now))}, ${weekday(dayOf(now))} ${hour(now)}`

export const saves = {
  /** Nel menu (PA-14, SC-21). */
  menu: {
    words: {
      // sotto «Continua», che cosa si riapre
      last: ({ shop, now }: { shop: string; now: Time }) => `${shop}, ${moment(now)}`,
    },
    buttons: { continue: 'Continua', looking: 'Cerco le partite…' },
    refusals: { none: 'Non hai ancora partite.' },
  },
  /** Riaprire una copia (PA-96), e perché non si può (PA-119, SC-191). */
  load: {
    buttons: { opening: 'Apro la partita…' },
    refusals: {
      gone: 'Questa copia non c’è più.',
      convert: 'La versione nuova non apre questa partita. È al sicuro: riprova più avanti.',
      newer: 'Questa partita è stata salvata con una versione più nuova. Ricarica la pagina.',
    },
  },
  /** Che cosa si fa della partita dello slot 1, prima che un'altra ne prenda il posto (PA-29, PA-97, SC-23, SC-152). */
  room: {
    words: {
      taken: 'Nello slot 1 c’è già una partita.',
      game: ({ shop, now, balance }: { shop: string; now: Time; balance: Cents }) => `${shop}, ${moment(now)}, ${money(balance)}`,
      back: ({ now }: { now: Time }) => `Torni al ${moment(now)}.`,
      // il nome c'è solo se l'ha scritto il giocatore (PA-92)
      lost: ({ name, shop, now, balance }: { name: string; shop: string; now: Time; balance: Cents }) => `Si perde ${name && `“${name}”, `}${shop}, ${moment(now)}, ${money(balance)}.`,
    },
    buttons: {
      keepIn: ({ slot }: { slot: number }) => `Conservala nello slot ${slot}`,
      keeping: 'Conservo la partita…',
      replace: 'Sostituiscila',
      goBack: ({ now }: { now: Time }) => `Torna al giorno ${count(dayOf(now))}, ${hour(now)}`,
    },
    // PA-118
    refusals: { notKept: 'Non riesco a conservare la partita. Riprova tra poco.' },
  },
} satisfies Topic
