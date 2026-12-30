// Le partite salvate: «Continua», che cosa si legge di una copia, la domanda su quella che si perde.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import type { Cents, Time } from '../../shared/basics'
import { dayOf } from '../../shared/slots'
import { format } from '../format'
import type { Topic } from '../sentences'

const { money, count, hour, clock, weekday } = format.it
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
const moment = (now: Time): string => `giorno ${count(dayOf(now))}, ${weekday(dayOf(now))} ${hour(now)}`
/** Un momento vero, nell'ora di chi legge. */
const date = ({ year, month, day, minutes }: { year: number; month: number; day: number; minutes: number }): string => `${day} ${MONTHS[month]} ${year}, ${clock(minutes)}`

export const saves = {
  /** Nel menu (PA-14, SC-21). */
  menu: {
    words: {
      // sotto «Continua», che cosa si riapre
      last: ({ shop, now }: { shop: string; now: Time }) => `${shop}, ${moment(now)}`,
    },
    buttons: { continue: 'Continua', load: 'Carica partita', looking: 'Cerco le partite…' },
    refusals: { none: 'Non hai ancora partite.' },
  },
  /** Le copie che il sito non ha ancora: prima del menu (SC-19), e uscendo dall'account (PA-121). */
  late: {
    words: {
      missing: ({ now }: { now: Time }) => `La partita del ${moment(now)}, non è ancora sul sito.`,
      sending: 'La mando adesso.',
      which: ({ n, all }: { n: number; all: number }) => `${count(n)} di ${count(all)}`,
      missingAll: ({ copies }: { copies: number }) => `${count(copies)} copie non sono ancora sul sito.`,
      stays: 'La copia resta in questo browser e parte quando rientri.',
      stayAll: 'Le copie restano in questo browser e partono quando rientri.',
      elsewhere: 'Adesso stai giocando in un’altra finestra o su un altro computer. Esci da lì e riprova: intanto la copia resta in questo browser.',
    },
    buttons: { toMenu: 'Vai al menu' },
  },
  /** Una copia di questo browser, e ciò che il sito ha al suo posto: decide il giocatore (PA-108, PA-121, SC-26). */
  apart: {
    words: {
      differs: 'Sul sito c’è una copia diversa.',
      erased: ({ slot }: { slot: number }) => `Lo slot ${slot} è stato eliminato, ma in questo browser ce n’è ancora una copia.`,
      here: 'In questo browser',
      there: 'Sul sito',
      // la copia in cui la partita è arrivata più in là
      ahead: 'Più avanti',
      keptIn: ({ slot }: { slot: number }) => `Se la conservi va nello slot ${slot}, se no si perde.`,
      lostIfNot: 'Se non la conservi si perde.',
      // tutti e due gli slot manuali sono pieni (PA-109)
      where: 'Dove la conservi?',
      reopening: 'Si riparte dalla copia del sito.',
    },
    buttons: { useTheirs: 'Usa quella del sito', keep: 'Conserva questa copia', putBack: 'Rimettila lì', drop: 'Lasciala perdere' },
  },
  /** Un account gioca in una finestra alla volta: chi ne apre un'altra (PA-106), e chi era nella prima (PA-107). */
  window: {
    words: {
      elsewhere: 'La partita è aperta in un’altra finestra.',
      savedAt: ({ minutes }: { minutes: number }) => `Ultimo salvataggio alle ${clock(minutes)}.`,
      moved: 'La partita continua in un’altra finestra.',
      choose: 'Se la riprendi qui, riparti dall’ultima copia salvata di là, e questa si perde.',
    },
    buttons: { here: 'Continua qui', resume: 'Riprendila qui' },
  },
  /** L'accesso è finito mentre si giocava (PA-122, PA-125). */
  access: {
    words: { over: 'Per salvare serve di nuovo l’accesso.', stays: 'La copia resta in questo browser e parte quando rientri.' },
    buttons: { toSignIn: 'Torna all’accesso' },
    refusals: { another: ({ username }: { username: string }) => `Questa partita è dell’account ${username}: entra con quello.` },
  },
  /** I tre slot, e che cosa si legge su ognuno (PA-87, SC-24, SC-151). */
  slots: {
    words: {
      title: 'Carica partita',
      slot: ({ slot }: { slot: number }) => `Slot ${slot}`,
      empty: 'Vuoto',
      // una copia a cui il giocatore non ha dato un nome si chiama con il suo momento (PA-92)
      unnamed: ({ now }: { now: Time }) => `Giorno ${count(dayOf(now))}, ${hour(now)}`,
      moment: ({ now }: { now: Time }) => `Giorno ${count(dayOf(now))}, ${weekday(dayOf(now))} ${hour(now)}`,
      // quando si è salvata davvero
      date: (at: Parameters<typeof date>[0]) => date(at),
    },
    buttons: { load: 'Carica' },
  },
  /** Eliminare uno slot (PA-98, SC-215): si vede ogni copia che si perde. */
  erase: {
    words: {
      // il cestino di uno slot, per chi legge ad alta voce
      slot: ({ slot }: { slot: number }) => `Elimina lo slot ${slot}`,
      question: ({ copies }: { copies: number }) => (copies === 1 ? 'Eliminare questa partita?' : `Eliminare ${count(copies)} copie?`),
      forGood: 'Non si può tornare indietro.',
    },
    buttons: { erase: ({ copies }: { copies: number }) => (copies === 1 ? 'Elimina' : `Elimina ${count(copies)} copie`), erasing: 'Elimino…' },
  },
  /** A che punto è la copia più nuova (PA-103). */
  state: { words: { saved: 'Salvato', waiting: 'In attesa', unsynced: 'Da sincronizzare' } },
  /** «Partita», nelle impostazioni (SC-151): si salva a mano (SC-152) e si esce (PA-99, PA-100). */
  page: {
    words: {
      last: (at: Parameters<typeof date>[0]) => `Ultimo salvataggio: ${date(at)}`,
      saveIn: ({ slot }: { slot: number }) => `Salva nello slot ${slot}`,
      name: 'Nome',
      // che cosa succede scegliendo «Esci lo stesso»
      stays: 'Il sito non risponde. La partita resta in questo browser e parte la prossima volta.',
    },
    buttons: { saveHere: 'Salva qui', save: 'Salva', saving: 'Salvo la partita…', leave: 'Esci', leaveAnyway: 'Esci lo stesso' },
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
