// Che cosa vorrebbe chi abita intorno: quando verrebbe e che cosa gli serve (CL-12…16, CL-40…45, CL-144). Lo dicono solo il seme della
// partita, il giorno e il numero del cliente. Rifare il conto dà sempre la stessa risposta (CL-14): per questo niente di ciò si salva.
import {
  ALWAYS_NEEDED, DEMAND, DEPARTMENT_WEIGHTS, FIRST_LIST, LONGER_LIST, MOST_UNITS, PEOPLE_A_DAY, VISIT_HOURS, WEEKDAYS, WEEKEND_FROM, WHOLE, getProduct,
} from '../../catalog'
import type { CatalogId, Time } from '../../shared/basics'
import { STREAM, pick, roll, textId } from '../../shared/dice'
import type { Visit } from '../money/accept'
import type { PhotoState } from '../state'
import { startOf, weekdayOf } from '../time/clock'

/** Una visita possibile: chi, e a che minuto vorrebbe arrivare. */
export interface Wish { readonly group: number; readonly at: Time }

/** Chi vorrebbe venire in un giorno, dal primo che arriva; a pari istante, dal numero più basso. Si numerano da 0 ogni giorno (CL-12). */
export function wishesOf(seed: number, day: number): readonly Wish[] {
  const count = Math.round((PEOPLE_A_DAY * WEEKDAYS[weekdayOf(day)]) / WHOLE)
  return Array.from({ length: count }, (_, group) => ({ group, at: startOf(day) + timeOf(seed, { group, day }) }))
    .sort((a, b) => a.at - b.at || a.group - b.group)
}
/** A che ora: prima la fascia, che pesa quanto dice CL-16, poi un istante qualsiasi lì dentro. */
function timeOf(seed: number, { group, day }: Visit): Time {
  const kind = weekdayOf(day) < WEEKEND_FROM ? 'weekday' : 'weekend'
  let left = pick(VISIT_HOURS.reduce((sum, band) => sum + band[kind], 0), seed, STREAM.minute, group, day)
  let from: Time = 0
  for (const band of VISIT_HOURS) {
    if (left < band[kind]) return from + pick(band.until - from, seed, STREAM.minute, group, day, 1)
    left -= band[kind]
    from = band.until
  }
  throw new Error('clienti: le fasce del giorno sono finite prima dei loro pesi')
}

/** Quanto pesa un prodotto, in millesimi: il reparto per la richiesta (CL-43). */
export function weightOf(product: CatalogId): number {
  const { department, demand } = getProduct(product), weight = DEPARTMENT_WEIGHTS[department]
  if (weight === undefined) throw new Error(`clienti: il reparto «${department}» non ha un peso`)
  return weight * DEMAND[demand]
}
/** Che cosa serve quel giorno, nell'ordine in cui entra nella lista: ogni prodotto ha i suoi due tiri, e uno in più non sposta quelli degli altri. */
export function neededBy(seed: number, { group, day }: Visit, asked: readonly CatalogId[]): readonly CatalogId[] {
  return asked.map((product) => ({ product, id: textId(product) }))
    .filter(({ product, id }) => pick(ALWAYS_NEEDED, seed, STREAM.needed, group, day, id) < weightOf(product))
    .map(({ product, id }) => ({ product, place: roll(seed, STREAM.listOrder, group, day, id) }))
    .sort((a, b) => a.place - b.place)
    .map(({ product }) => product)
}

/** Un articolo della lista: che cosa, e quanti pezzi. */
export interface Article { readonly product: CatalogId; readonly units: number }
/**
 * La lista della spesa (CL-39, CL-40), dal primo articolo, con i pezzi di ognuno (CL-12). Vuota se resta a casa: quel giorno non gli serve niente, o niente di ciò che gli
 * serve ha un ripiano in sala. Se un ripiano non ce l'ha nessuno, sono tutti alla pari: verrà a vedere, e non troverà niente.
 */
export function listOf(seed: number, visit: Visit, { asked, shown }: PhotoState): readonly Article[] {
  const needed = neededBy(seed, visit, asked)
  const there = shown.length === 0 ? needed : needed.filter((product) => shown.includes(product))
  if (there.length === 0) return []
  const { group, day } = visit, most = shown.length < LONGER_LIST.products ? FIRST_LIST.items : LONGER_LIST.items
  const items = 1 + pick(most, seed, STREAM.items, group, day), list: CatalogId[] = []
  for (let place = 0; place < items; place++) {
    const among = pick(FIRST_LIST.outOf, seed, STREAM.fromShelves, group, day, place) < FIRST_LIST.fromShelves ? there : needed
    // finiti quelli, il posto resta vuoto
    const product = among.find((one) => !list.includes(one))
    if (product !== undefined) list.push(product)
  }
  return list.map((product) => ({ product, units: 1 + pick(MOST_UNITS, seed, STREAM.units, group, day, textId(product)) }))
}
