// Come si scrivono soldi, numeri, ore, durate e percentuali (SC-186). Nessun altro file mette insieme da sé cifre e segni.
import type { Cents, PerMille, Time } from '../shared/basics'
import type { Names } from '../shared/catalog'

export type Language = keyof Names

// Le unità di `Time` (../shared/basics.ts). Non arrivano da @/catalog: chi scrive solo un importo, come le pagine prima di giocare, si
// porterebbe dietro tutto il catalogo, circa 200 kB.
export const MINUTE: Time = 1_000
const DAY: Time = 1_440_000

/** Lo spazio fra una cifra e ciò che la segue: non va mai a capo, così «€» non resta da solo su una riga. Non è lo spazio della tastiera. */
const GAP = '\u00a0'
/** Il segno meno vero, più lungo del trattino. */
const MINUS = '\u2212'
/** Non si vede, e tiene insieme il meno e l'euro che lo segue: andando a capo fra i due, un debito si leggerebbe come un guadagno. */
const JOINED = '\u2060'

export interface Format {
  /** Un importo: «1.250,50 €», e se è tondo «600 €». */
  readonly money: (cents: Cents) => string
  /** Un importo sempre con due decimali, per le colonne e i cartellini del prezzo: «600,00 €». */
  readonly fullMoney: (cents: Cents) => string
  /** Un incasso, sopra la cassa: «+13,00 €» (AS-102). */
  readonly income: (cents: Cents) => string
  /** Di quanto sono cambiati i soldi, sempre con il suo segno: «+43,20 €», «−12,00 €», e senza segno «0,00 €» (AS-28). */
  readonly change: (cents: Cents) => string
  /** Quante cose sono: «1.500». */
  readonly count: (n: number) => string
  /** Una parte di un tutto, con lo spazio intorno: la pagina «1 / 2», gli XP «1.450 / 2.000». */
  readonly outOf: (part: number, whole: number) => string
  /** Quanto è pieno un ripiano, dove di posto ce n'è poco: «14/20». */
  readonly filled: (units: number, holds: number) => string
  /** Le caselle che occupa un arredo, larghezza e profondità: «2 × 1». */
  readonly measures: (width: number, depth: number) => string
  /** L'ora di un istante della partita: «18:00». */
  readonly hour: (at: Time) => string
  /** Un'ora dai suoi minuti dalle 00:00, come negli orari di apertura: «08:00», e in fondo «24:00». */
  readonly clock: (minutes: number) => string
  /** Una durata, a parole: «45 minuti», «2 ore», «1 ora e 30 minuti». Un minuto cominciato conta intero: finché manca qualcosa non si legge mai zero. */
  readonly duration: (time: Time) => string
  /** «87,5%», e se è tonda «87%». */
  readonly percent: (perMille: PerMille) => string
  /** Di quanto cambia qualcosa, sempre con il segno: «+30%», «−25%». */
  readonly percentChange: (perMille: PerMille) => string
  /** Il giorno della settimana di un giorno della partita. Il giorno 1 è lunedì (PA-49). */
  readonly weekday: (day: number) => string
}

/** Una forma per una cosa sola e una per tutte le altre quantità, zero compreso: all'italiano e all'inglese bastano. */
export const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many)

interface Habits {
  readonly thousands: string
  readonly decimals: string
  readonly euros: (amount: string) => string
  /** Il meno davanti a un importo. */
  readonly minus: string
  readonly hour: readonly [one: string, many: string]
  readonly minute: readonly [one: string, many: string]
  /** Fra le ore e i minuti. */
  readonly and: string
  readonly week: readonly string[]
}

const two = (n: number): string => String(n).padStart(2, '0')

function formatWith({ thousands, decimals, euros, minus, hour, minute, and, week }: Habits): Format {
  const size = (n: number): number => Math.round(Math.abs(n))
  const sign = (n: number, minus = MINUS): string => (n < 0 && size(n) > 0 ? minus : '')
  const grouped = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, thousands)
  const amount = (cents: Cents, full: boolean): string => {
    const whole = grouped(Math.floor(size(cents) / 100)), rest = size(cents) % 100
    return euros(full || rest > 0 ? whole + decimals + two(rest) : whole)
  }
  const units = (n: number, [one, many]: Habits['minute']): string => grouped(n) + GAP + plural(n, one, many)
  const clock = (minutes: number): string => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`
  const percent = (perMille: PerMille): string => {
    const whole = grouped(Math.floor(size(perMille) / 10)), rest = size(perMille) % 10
    return `${sign(perMille)}${rest > 0 ? whole + decimals + rest : whole}%`
  }
  return {
    money: (cents) => sign(cents, minus) + amount(cents, false),
    fullMoney: (cents) => sign(cents, minus) + amount(cents, true),
    income: (cents) => `+${amount(cents, true)}`,
    change: (cents) => (cents > 0 ? '+' : sign(cents, minus)) + amount(cents, true),
    count: (n) => sign(n) + grouped(size(n)),
    outOf: (part, whole) => `${grouped(part)}${GAP}/${GAP}${grouped(whole)}`,
    filled: (units, holds) => `${grouped(units)}/${grouped(holds)}`,
    measures: (width, depth) => `${width}${GAP}×${GAP}${depth}`,
    hour: (at) => clock(Math.floor((at % DAY) / MINUTE)),
    clock,
    duration: (time) => {
      const all = Math.ceil(time / MINUTE), hours = Math.floor(all / 60), rest = all % 60
      if (hours === 0) return units(rest, minute)
      return units(hours, hour) + (rest > 0 ? and + units(rest, minute) : '')
    },
    percent,
    percentChange: (perMille) => (perMille > 0 ? '+' : '') + percent(perMille),
    weekday: (day) => week[(day - 1) % week.length],
  }
}

export const format: Readonly<Record<Language, Format>> = {
  it: formatWith({
    thousands: '.',
    decimals: ',',
    euros: (amount) => `${amount}${GAP}€`,
    minus: MINUS,
    hour: ['ora', 'ore'],
    minute: ['minuto', 'minuti'],
    and: ' e ',
    week: ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'],
  }),
  en: formatWith({
    thousands: ',',
    decimals: '.',
    euros: (amount) => `€${amount}`,
    minus: MINUS + JOINED,
    hour: ['hour', 'hours'],
    minute: ['minute', 'minutes'],
    and: ' ',
    week: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  }),
}

/** «il 66%», «l’8%», «lo 0%»: in italiano l’articolo segue come si legge il numero. */
export const thePercent = (whole: number): string => `${whole === 0 ? 'lo ' : [1, 8, 11].includes(whole) || (whole >= 80 && whole < 90) ? 'l’' : 'il '}${format.it.percent(whole * 10)}`
