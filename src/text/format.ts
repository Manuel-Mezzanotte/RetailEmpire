// Come si scrivono soldi, numeri, ore, durate e percentuali (SC-186). Nessun altro file mette insieme da sé cifre e segni.
import type { Cents, PerMille, Time } from '../shared/basics'
import type { Names } from '../shared/catalog'

export type Language = keyof Names

// Le unità di `Time` (../shared/basics.ts). Non arrivano da @/catalog: chi scrive solo un importo, come le pagine prima di giocare, si
// porterebbe dietro tutto il catalogo, circa 200 kB.
const MINUTE: Time = 1_000
const DAY: Time = 1_440_000

/** Lo spazio fra una cifra e ciò che la segue: non va mai a capo, così «€» non resta da solo su una riga. Non è lo spazio della tastiera. */
const GAP = '\u00a0'
/** Il segno meno vero, più lungo del trattino. */
const MINUS = '\u2212'

export interface Format {
  /** Un importo: «1.250,50 €», e se è tondo «600 €». */
  readonly money: (cents: Cents) => string
  /** Un importo sempre con due decimali, per le colonne e i cartellini del prezzo: «600,00 €». */
  readonly fullMoney: (cents: Cents) => string
  /** Un incasso, sopra la cassa: «+13,00 €» (AS-102). */
  readonly income: (cents: Cents) => string
  /** Quante cose sono: «1.500». */
  readonly count: (n: number) => string
  /** Una parte di un tutto, con lo spazio intorno: la pagina «1 / 2», gli XP «1.450 / 2.000». */
  readonly outOf: (part: number, whole: number) => string
  /** Le caselle che occupa un arredo, larghezza e profondità: «2 × 1». */
  readonly measures: (width: number, depth: number) => string
  /** L'ora di un istante della partita: «18:00». */
  readonly hour: (at: Time) => string
  /** Un'ora dai suoi minuti dalle 00:00, come negli orari di apertura: «08:00», e in fondo «24:00». */
  readonly clock: (minutes: number) => string
  /** Una durata in ore e minuti: «02.00». Un minuto cominciato conta intero: finché manca qualcosa non si legge mai zero. */
  readonly duration: (time: Time) => string
  /** Una durata breve dentro una frase, tutta in minuti: «15 minuti». Anche qui un minuto cominciato conta intero. */
  readonly minutes: (time: Time) => string
  /** «87,5%», e se è tonda «87%». */
  readonly percent: (perMille: PerMille) => string
  /** Il giorno della settimana di un giorno della partita. Il giorno 1 è lunedì (PA-49). */
  readonly weekday: (day: number) => string
}

/** Una forma per una cosa sola e una per tutte le altre quantità, zero compreso: all'italiano e all'inglese bastano. */
export const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many)

interface Habits {
  readonly thousands: string
  readonly decimals: string
  readonly euros: (amount: string) => string
  readonly hoursAndMinutes: (hours: number, minutes: string) => string
  readonly minute: readonly [one: string, many: string]
  readonly week: readonly string[]
}

const two = (n: number): string => String(n).padStart(2, '0')

function formatWith({ thousands, decimals, euros, hoursAndMinutes, minute, week }: Habits): Format {
  const size = (n: number): number => Math.round(Math.abs(n))
  const sign = (n: number): string => (n < 0 && size(n) > 0 ? MINUS : '')
  const grouped = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, thousands)
  const amount = (cents: Cents, full: boolean): string => {
    const whole = grouped(Math.floor(size(cents) / 100)), rest = size(cents) % 100
    return euros(full || rest > 0 ? whole + decimals + two(rest) : whole)
  }
  const wholeMinutes = (time: Time): number => Math.ceil(time / MINUTE)
  const clock = (minutes: number): string => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`
  return {
    money: (cents) => sign(cents) + amount(cents, false),
    fullMoney: (cents) => sign(cents) + amount(cents, true),
    income: (cents) => `+${amount(cents, true)}`,
    count: (n) => sign(n) + grouped(size(n)),
    outOf: (part, whole) => `${grouped(part)}${GAP}/${GAP}${grouped(whole)}`,
    measures: (width, depth) => `${width}${GAP}×${GAP}${depth}`,
    hour: (at) => clock(Math.floor((at % DAY) / MINUTE)),
    clock,
    duration: (time) => {
      const minutes = wholeMinutes(time)
      return hoursAndMinutes(Math.floor(minutes / 60), two(minutes % 60))
    },
    minutes: (time) => grouped(wholeMinutes(time)) + GAP + plural(wholeMinutes(time), ...minute),
    percent: (perMille) => {
      const whole = grouped(Math.floor(size(perMille) / 10)), rest = size(perMille) % 10
      return `${sign(perMille)}${rest > 0 ? whole + decimals + rest : whole}%`
    },
    weekday: (day) => week[(day - 1) % week.length],
  }
}

export const format: Readonly<Record<Language, Format>> = {
  it: formatWith({
    thousands: '.',
    decimals: ',',
    euros: (amount) => `${amount}${GAP}€`,
    hoursAndMinutes: (hours, minutes) => `${two(hours)}.${minutes}`,
    minute: ['minuto', 'minuti'],
    week: ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'],
  }),
  en: formatWith({
    thousands: ',',
    decimals: '.',
    euros: (amount) => `€${amount}`,
    hoursAndMinutes: (hours, minutes) => `${hours}h${GAP}${minutes}m`,
    minute: ['minute', 'minutes'],
    week: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  }),
}
