// La barra in alto e quella in basso, con le finestrelle che ne scendono, i comandi della vista e la posa.
// Com'è fatto un file di testi, e quanto può essere lungo ognuno: ../sentences.ts.
import { nameOf } from '../../catalog'
import type { CatalogId, Cents, Named, Time } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import { dayOf } from '../../shared/slots'
import { format, plural } from '../format'
import { furnitureName } from '../names'
import type { Topic } from '../sentences'

const { money, count, outOf, hour, clock, weekday, duration } = format.it
const DAY = 1_440_000
/** Come si chiama ogni incarico: le stesse parole del pulsante che lo dà (SC-58). */
const WORK: Readonly<Record<OwnerWork['kind'], string>> = { build: 'Monta', restock: 'Rifornisci', restockProduct: 'Rifornisci tutti', takeBack: 'Riporta in magazzino', putBack: 'Rimetti a posto', store: 'Porta in magazzino', serve: 'Servi' }
const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1)
/** Quanto torna di un muro che si copre (CO-128). */
const comesBack = (back: Cents): string => (back === 0 ? 'non torna niente' : `${plural(back / 100, 'torna', 'tornano')} ${money(back)}`)
/** Oltre un giorno intero l'ora da sola inganna: «alle 08:00» sembrerebbe domani. */
const isFar = (at: Time, now: Time): boolean => at - now >= DAY

export const bars = {
  /** Le sezioni del tablet (SC-71): lo stesso nome sul pulsante in basso e in cima al tablet. */
  sections: {
    buttons: { build: 'Costruisci', products: 'Prodotti', finance: 'Finanze', settings: 'Impostazioni', manual: 'Manuale' },
  },
  top: {
    buttons: { pause: 'Metti in pausa', resume: 'Fai ripartire' },
    info: {
      // fino alla fase 3, quando ci sarà dove spenderli (SC-29)
      points: 'Ne arrivano a ogni livello, e si mettono da parte per l’albero dello sviluppo.',
    },
    words: {
      level: ({ level }: { level: number }) => `Livello ${count(level)}`,
      xp: ({ xp, needed }: { xp: number; needed: number }) => `${outOf(xp, needed)} XP`,
      points: ({ points }: { points: number }) => `${count(points)} PS`,
      pointsAre: 'Punti sviluppo',
      // un livello nuovo (AS-106): il numero, e sotto i punti ricevuti
      reached: ({ level }: { level: number }) => `Livello ${count(level)}`,
      received: ({ points }: { points: number }) => plural(points, '+1 punto sviluppo', `+${count(points)} punti sviluppo`),
      // «Sabato 11:24», poi « · giorno 34», poi «, anno 2»: se non c'è posto si toglie l'ultimo pezzo (SC-194)
      time: ({ minute, day }: { minute: Time; day: number }) => `${capital(weekday(day))} ${hour(minute)}`,
      day: ({ day }: { day: number }) => `giorno ${count(day)}`,
      year: ({ year }: { year: number }) => `anno ${count(year)}`,
      paused: 'In pausa',
      begin: 'Premi Spazio per cominciare',
      open: 'Aperto',
      closing: 'In chiusura',
      closed: 'Chiuso',
    },
  },
  /** La finestrella dello stato del negozio (SC-133). La sua prima riga è una frase delle schede, `sayCard`. */
  opening: {
    buttons: {
      open: 'Apri ora',
      close: 'Chiudi ora',
      // un giorno (SC-135): chiuso, sempre aperto, uguale agli altri; e le sue chiusure
      closed: 'Chiuso',
      always: '24 ore',
      copy: 'Copia su tutti',
      addClosure: 'Aggiungi una chiusura',
      addHours: 'Metti un orario',
      join: 'Togli',
      // il salto (SC-136): il giorno si legge quando non è oggi; `days`, quanti giorni mancano. Senza un'ora, quando non si può
      skip: ({ at, days }: { at: Time; days: number }) => (days === 0 ? `Salta alle ${hour(at)}` : `Salta a ${days === 1 ? 'domani' : weekday(dayOf(at))}, ${hour(at)}`),
      cannotSkip: 'Salta',
    },
    refusals: {
      earliest: 'Più presto non si può.',
      latest: 'Più tardi non si può.',
      lastSlot: 'Per chiudere tutto il giorno premi “Chiuso”.',
      noClosure: 'Qui non ci sta un’altra chiusura.',
    },
    words: {
      // accanto al cartello (SC-134), su due righe: la seconda è quella che conta. `day`: `null` se è oggi
      opensDay: ({ day }: { day: number | null }) => `Riapre ${day === null ? 'oggi' : weekday(day)}`,
      closesDay: ({ day }: { day: number | null }) => `Chiude ${day === null ? 'oggi' : weekday(day)}`,
      atHour: ({ at }: { at: Time }) => `alle ${hour(at)}`,
      atMidnight: 'a mezzanotte',
      untilPress: 'Finché non premi',
      pressOpen: '“Apri ora”',
      pressClose: '“Chiudi ora”',
      firstTime: 'La prima volta',
      byHand: 'apri tu',
      notNow: 'Per ora non',
      canOpen: 'può aprire',
      // la settimana, e un giorno
      week: 'Settimana',
      day: ({ day }: { day: number }) => capital(weekday(day)),
      shortDay: ({ day }: { day: number }) => capital(weekday(day)).slice(0, 3),
      closed: 'Chiuso',
      open: 'Aperto',
      slot: ({ from, to }: { from: number; to: number }) => `${clock(from)}–${clock(to)}`,
      openFor: ({ time }: { time: Time }) => `Aperto ${duration(time)}`,
      closedFor: ({ time }: { time: Time }) => `Chiuso ${duration(time)}`,
      // per chi legge ad alta voce: di quale ora sono il «−» e il «+», che cosa toglie il cestino, quale chiusura se ne va
      step: ({ at, opens, later }: { at: number; opens: boolean; later: boolean }) => `${opens ? 'Apre' : 'Chiude'} alle ${clock(at)}: mezz’ora ${later ? 'dopo' : 'prima'}`,
      remove: ({ from, to }: { from: number; to: number }) => `Togli l’orario ${clock(from)}–${clock(to)}`,
      join: ({ from, to }: { from: number; to: number }) => `Togli la chiusura ${clock(from)}–${clock(to)}`,
      skipTo: 'Salta a',
      // che cosa succede intanto (PA-82)
      arriving: ({ crates, parcels }: { crates: number; parcels: number }) =>
        `${plural(crates + parcels, 'Arriva', 'Arrivano')} ${[crates > 0 && plural(crates, '1 collo', `${count(crates)} colli`), parcels > 0 && plural(parcels, '1 arredo', `${count(parcels)} arredi`)].filter(Boolean).join(' e ')}`,
      noArrivals: 'Nessun arrivo',
      toBuild: ({ toBuild }: { toBuild: number }) => plural(toBuild, '1 pacco da montare', `${count(toBuild)} pacchi da montare`),
      tasks: ({ tasks }: { tasks: number }) => plural(tasks, '1 lavoro in lista', `${count(tasks)} lavori in lista`),
      noTasks: 'Nessun lavoro',
      // mentre il tempo corre, e dopo (SC-137)
      until: ({ at, now }: { at: Time; now: Time }) => (isFar(at, now) ? `Fino a ${weekday(dayOf(at))} ${hour(at)}` : `Fino alle ${hour(at)}`),
      arrived: 'Arrivato',
      built: 'Montato',
      nothing: 'Intanto non è successo niente.',
    },
  },
  view: {
    buttons: { walls: 'Muri', outside: 'Fuori', owner: 'Tu', all: 'Tutto il negozio' },
  },
  placing: {
    buttons: { turn: 'Ruota', grid: 'Griglia' },
    words: {
      // SC-42: il tasto da tenere premuto, e che cosa fa
      shift: 'Maiusc',
      more: 'Un altro',
      price: ({ price, after }: { price: Cents; after: Cents }) => `${money(price)}, ${plural(after / 100, 'resta', 'restano')} ${money(after)}`,
      another: ({ price, after }: { price: Cents; after: Cents }) => `Ne compri un altro: ${money(price)}, ${plural(after / 100, 'resta', 'restano')} ${money(after)}`,
      arrives: ({ delivery, building }: { delivery: Time; building: Time }) => `Arriva tra ${duration(delivery)}, poi ${duration(building)} di montaggio`,
      atOnce: 'È pronto appena pagato',
      // al posto del prezzo, per ciò che si sposta (SC-43)
      free: 'Gratis',
      // SO-13: dopo questa spesa non basterebbero i soldi per…
      shortCheckout: 'Dopo non bastano per una cassa',
      shortGoods: 'Dopo non bastano per la prima merce',
      shortBags: 'Dopo non bastano per le buste',
    },
  },
  /** La barra dei muri (SC-44). */
  walls: {
    buttons: { done: 'Basta' },
    words: {
      label: 'I pezzi di muro',
      // SC-44: che cosa c'è già lì, e quanto torna (CO-128). Un pezzo largo può coprirne di diversi: se i nomi non ci stanno, quanti sono
      instead: ({ pieces, back }: { pieces: readonly CatalogId[]; back: Cents }) => `Al posto di: ${[...new Set(pieces)].map((piece) => nameOf(piece).it).join(' e ')}, ${comesBack(back)}`,
      insteadMany: ({ count: many, back }: { count: number; back: Cents }) => `Al posto di: ${count(many)} pezzi, ${comesBack(back)}`,
      placed: ({ placed, spent }: { placed: number; spent: Cents }) => `${plural(placed, 'Messo 1 pezzo', `Messi ${count(placed)} pezzi`)}, ${spent < 0 ? plural(-spent / 100, 'tornato', 'tornati') : plural(spent / 100, 'speso', 'spesi')} ${money(Math.abs(spent))}`,
    },
  },
  /** «Dipingi» (SC-51). */
  paint: {
    buttons: {
      piece: 'Un pezzo', whole: 'Stanza',
      walls: 'Muri', floor: 'Pavimento',
      // il contagocce: prende il colore da una cosa del negozio (CO-116)
      dropper: 'Copia',
      apply: 'Applica', original: 'Colori iniziali',
    },
    info: { how: 'Trascina il pennello su muri o pavimenti, poi premi «Applica». Da fuori, «Stanza» è tutto l’esterno del negozio.' },
    words: {
      name: 'Dipingi',
      what: 'Che cosa si dipinge',
      part: 'Quale parte',
      all: 'Le tinte',
      company: 'I tuoi colori',
      original: 'Colore iniziale',
      free: 'gratis',
      // le 24 tinte di AS-26, con il numero che hanno in `TINTS`
      tints: {
        0: 'Bianco', 1: 'Crema', 2: 'Sabbia', 3: 'Grigio chiaro', 4: 'Grigio', 5: 'Antracite', 6: 'Legno chiaro', 7: 'Legno scuro',
        8: 'Rosa cipria', 9: 'Pesca', 10: 'Giallo chiaro', 11: 'Verde salvia', 12: 'Verde acqua', 13: 'Celeste', 14: 'Lilla', 15: 'Tortora',
        16: 'Mattone', 17: 'Arancio', 18: 'Giallo', 19: 'Verde prato', 20: 'Verde petrolio', 21: 'Blu', 22: 'Lampone', 23: 'Viola',
      },
    },
  },
  /** La lista dei lavori del proprietario (SC-231). */
  tasks: {
    words: {
      list: 'I lavori in lista',
      task: ({ work, on }: { work: OwnerWork['kind']; on: Named | { product: CatalogId } | null }) => [WORK[work], on && ('product' in on ? nameOf(on.product).it : furnitureName(on, 'it'))].filter(Boolean).join(': '),
      drop: 'Togli dalla lista',
    },
  },
  /** La riga accanto al puntatore, dopo il nome (SC-35). */
  pointer: {
    words: {
      // «4 su 30» non va mai a capo a metà: prima va a capo il nome
      onShelf: ({ product, units, holds }: { product: CatalogId; units: number; holds: number }) => `${nameOf(product).it} ${count(units)}\u00a0su\u00a0${count(holds)}`,
      inLine: ({ line }: { line: number }) => `${count(line)} in fila`,
      onTheWay: 'in arrivo',
      toBuild: 'da montare',
      crates: ({ crates }: { crates: number }) => `Scarico · ${plural(crates, '1 collo', `${count(crates)} colli`)}`,
      // finito di scaricare resta solo il nome
      truck: ({ aboard }: { aboard: number }) => (aboard ? `Camion · ${plural(aboard, '1 collo', `${count(aboard)} colli`)} a bordo` : 'Camion'),
    },
  },
} satisfies Topic
