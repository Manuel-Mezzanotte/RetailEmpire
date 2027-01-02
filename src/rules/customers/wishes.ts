// Che cosa vorrebbe chi abita intorno: quando verrebbe, e che cosa gli serve (CL-13…18, CL-21, CL-39…49, CL-144…146). Lo dicono solo il seme
// della partita, il giorno e il numero del gruppo, più la fotografia dell'apertura. Rifare il conto dà sempre la stessa risposta (CL-14): per
// questo niente di ciò si salva.
import {
  ALWAYS_NEEDED, BIG_SHOP, BUDGET_OVER_LIST, COMES_ANYWAY, DAY_BANDS, DEMAND, DEPARTMENT_WEIGHTS, EURO, FAMILY_WEEKEND, FIRST_LIST, LIST_LENGTH, MATTERS, MORE_PIECES, NEW_SHOP,
  PIECES, PREFERENCE, PREFERRED, PROFILE_NUMBERS, TECH_DEPARTMENTS, USUAL_LIST, WEEKDAYS, WEEKDAY_HOURS, WEEKEND_FROM, WEEKEND_HOURS, WHOLE, ZONES, getProduct, type BornProfile,
} from '../../catalog'
import type { CatalogId, Cents, Time } from '../../shared/basics'
import { STREAM, pick, roll, textId } from '../../shared/dice'
import type { Visit } from '../money/accept'
import { share } from '../numbers/share'
import { isqrt, weighted } from '../numbers/weighted'
import type { ArticleState, PhotoState } from '../state'
import { startOf, weekdayOf } from '../time/clock'
import { SHARES, homeOf } from './neighbourhood'

/** Una visita possibile: chi, e a che minuto vorrebbe arrivare. */
export interface Wish { readonly group: number; readonly at: Time }

const isWeekend = (day: number): boolean => weekdayOf(day) >= WEEKEND_FROM

/**
 * Le visite possibili di un giorno (CL-15), dalla prima che arriva; a pari istante, dal gruppo con il numero più basso. `isNew`: sono i primi
 * giorni di apertura, e i Vicini sono più curiosi (CL-146). Un giorno con più visite cambia la soglia e mai il tiro: chi sarebbe venuto
 * comunque resta lo stesso.
 */
export function wishesOf(seed: number, day: number, isNew: boolean): readonly Wish[] {
  const wishes: Wish[] = []
  for (const { profile, zone, from, until } of SHARES) {
    const more = (profile === 'family' && isWeekend(day) ? FAMILY_WEEKEND : WHOLE) * (isNew && zone === 0 ? NEW_SHOP.nextDoor : WHOLE)
    const among = PROFILE_NUMBERS[profile].every * WHOLE, threshold = Math.round((WEEKDAYS[weekdayOf(day)] * more) / (WHOLE * WHOLE))
    for (let group = from; group < until; group++) {
      if (pick(among, seed, STREAM.wantsToCome, group, day) < threshold) wishes.push({ group, at: startOf(day) + timeOf(seed, profile, { group, day }) })
    }
  }
  return wishes.sort((a, b) => a.at - b.at || a.group - b.group)
}
/** A che ora: prima la fascia, che pesa quanto dice CL-16, poi un istante qualsiasi lì dentro. */
function timeOf(seed: number, profile: BornProfile, { group, day }: Visit): Time {
  const band = weighted(isWeekend(day) ? WEEKEND_HOURS : WEEKDAY_HOURS[profile], seed, STREAM.minute, group, day), from = band === 0 ? 0 : DAY_BANDS[band - 1]
  return from + pick(DAY_BANDS[band] - from, seed, STREAM.minute, group, day, 1)
}
/** Se con quell'attrattiva vale la pena partire (CL-18). La soglia è in millesimi di punto: a quella minima della zona non viene nessuno, a quella massima vengono tutti. */
export function isWorthIt(seed: number, { group, day }: Visit, attraction: number): boolean {
  const { nobody, everybody } = ZONES[homeOf(group).zone]
  return (attraction - nobody) * WHOLE > pick((everybody - nobody) * WHOLE, seed, STREAM.threshold, group, day)
}

/** Quanto pesa un prodotto per quel profilo, in millesimi: il reparto per la richiesta, e di più se il reparto lo preferisce (CL-43). */
export function weightOf(product: CatalogId, profile: BornProfile): number {
  const { department, demand } = getProduct(product), weight = DEPARTMENT_WEIGHTS[department]
  if (weight === undefined) throw new Error(`clienti: il reparto «${department}» non ha un peso`)
  const times = PREFERRED[department]?.includes(profile) ? (profile === 'techFan' ? PREFERENCE.techFan : PREFERENCE.times) : 1
  return weight * DEMAND[demand] * times
}
/** Che cosa serve quel giorno, nell'ordine in cui entra nella lista: ogni prodotto ha i suoi due tiri, e uno in più non sposta quelli degli altri (CL-144). */
export function neededBy(seed: number, { group, day }: Visit, asked: readonly CatalogId[]): readonly CatalogId[] {
  const { profile } = homeOf(group)
  return asked.map((product) => ({ product, id: textId(product) }))
    .filter(({ product, id }) => pick(ALWAYS_NEEDED, seed, STREAM.needed, group, day, id) < weightOf(product, profile))
    .map(({ product, id }) => ({ product, place: roll(seed, STREAM.listOrder, group, day, id) }))
    .sort((a, b) => a.place - b.place)
    .map(({ product }) => product)
}

/** Ciò che conta di quel giorno oltre alla fotografia. `isNew`: sono i primi giorni di apertura (CL-40). `knows`: è già entrato da poco, e sa che cosa vendi (CL-145). */
export interface Circumstances { readonly isNew: boolean; readonly knows: boolean }
/** Un articolo della lista: che cosa, quanti pezzi, e quanto importa. */
export type Article = Omit<ArticleState, 'went'>
/**
 * La lista della spesa (CL-39…48), dal primo articolo. Vuota se resta a casa: quel giorno non gli serve niente, o niente di ciò che gli serve ha un
 * ripiano in sala, e lo sa.
 */
export function listOf(seed: number, visit: Visit, { asked, shown }: PhotoState, { isNew, knows }: Circumstances): readonly Article[] {
  const { group, day } = visit, { profile } = homeOf(group), needed = neededBy(seed, visit, asked), reasons = needed.filter((product) => isReason(profile, product))
  if (reasons.length === 0) return []
  // i primi giorni, se un ripiano non ce l'ha nessuno, sono tutti alla pari: viene a vedere, e non trova niente
  const there = isNew && shown.length === 0 ? needed : needed.filter((product) => shown.includes(product))
  if (!reasons.some((product) => there.includes(product)) && (isNew || knows || pick(COMES_ANYWAY.oneIn, seed, STREAM.comesAnyway, group, day) > 0)) return []
  const list: CatalogId[] = [], { fromShelves, outOf } = isNew ? FIRST_LIST : USUAL_LIST
  for (let place = 0, items = itemsOf(seed, visit, shown.length, isNew); place < items; place++) {
    const isFromThere = there.length > 0 && pick(outOf, seed, STREAM.fromShelves, group, day, place) < fromShelves
    // finiti quelli, il posto resta vuoto
    const product = (isFromThere ? there : needed).find((one) => !list.includes(one) && (place > 0 || isReason(profile, one))) ?? (place === 0 ? reasons[0] : undefined)
    if (product !== undefined) list.push(product)
  }
  return list.map((product, place) => ({ product, units: unitsOf(seed, visit, product), matters: place === 0 ? 'essential' : mattersTo(seed, visit, product) }))
}
/** Se per quel prodotto si esce di casa: chi cerca tecnologia guarda solo i suoi due reparti (CL-21). */
const isReason = (profile: BornProfile, product: CatalogId): boolean => profile !== 'techFan' || TECH_DEPARTMENTS.includes(getProduct(product).department)

/** Quanti articoli, secondo quanti prodotti hanno un ripiano in sala (CL-40…42). */
function itemsOf(seed: number, { group, day }: Visit, products: number, isNew: boolean): number {
  if (isNew) return 1 + pick(FIRST_LIST.items, seed, STREAM.items, group, day)
  const { profile } = homeOf(group), isBig = profile === 'family' && pick(BIG_SHOP.outOf, seed, STREAM.bigShop, group, day) < (isWeekend(day) ? BIG_SHOP.weekend : BIG_SHOP.weekday)
  const [least, most] = isBig ? BIG_SHOP.items : PROFILE_NUMBERS[profile].items, wanted = least + pick(most - least + 1, seed, STREAM.items, group, day)
  const items = share(wanted, Math.min(WHOLE, LIST_LENGTH.least + isqrt(LIST_LENGTH.each * products)))
  return Math.max(1, products < LIST_LENGTH.few ? Math.min(items, Math.ceil(products / 2)) : items)
}
/** Quanti pezzi di un prodotto: lo dice il prezzo consigliato, e di due reparti se ne prende il doppio (CL-47). */
function unitsOf(seed: number, { group, day }: Visit, product: CatalogId): number {
  const { price, department } = getProduct(product), chances = PIECES.find(({ below }) => price < below), { departments, times, except } = MORE_PIECES
  if (!chances) throw new Error(`clienti: di quanti pezzi di ${product} si prendono non si sa niente, costa ${price}`)
  const units = 1 + weighted(chances.units, seed, STREAM.units, group, day, textId(product))
  return has(departments, department) && !has(except, product) ? units * times : units
}
const has = (ids: readonly CatalogId[], id: CatalogId): boolean => ids.includes(id)
/** Quanto gli importa un articolo che non è il primo (CL-48). */
function mattersTo(seed: number, { group, day }: Visit, product: CatalogId): ArticleState['matters'] {
  const { essential, normal, optional } = MATTERS
  return (['essential', 'normal', 'optional'] as const)[weighted([essential, normal, optional], seed, STREAM.matters, group, day, textId(product))]
}

/** Quanti soldi ha, in euro interi (CL-49): bastano sempre per la sua lista ai prezzi consigliati, e per questo si arrotonda in su. */
export function budgetOf(seed: number, { group, day }: Visit, list: readonly Article[]): Cents {
  const [least, most] = PROFILE_NUMBERS[homeOf(group).profile].budget, budget = least + pick((most - least) / EURO + 1, seed, STREAM.budget, group, day) * EURO
  const cost = list.reduce((sum, { product, units }) => sum + units * getProduct(product).price, 0)
  return cost > budget ? Math.ceil((cost * BUDGET_OVER_LIST) / (WHOLE * EURO)) * EURO : budget
}
