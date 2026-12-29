// I clienti del quaderno: chi vorrebbe venire, con che lista e quanto accetta, rifatti da capo leggendo i capitoli 4 e 5 e copiando i numeri
// a mano. Dal gioco si prendono solo i dadi (docs/tecnica/regole.md, 4), perché la sorte dev'essere la stessa.
import { pick, roll, textId, type Stream } from '../../src/shared/dice'
import type { CatalogId, Cents, Id } from '../../src/shared/basics'

/** Un minuto di gioco, e un giorno. */
export const MIN = 1_000, DAY = 1_440 * MIN
/**
 * Il prezzo consigliato in centesimi, il reparto (P dispensa, F banco frigo) e la richiesta, da docs/catalogo/prodotti.csv. L'olio non c'è:
 * si compra dalla fase 2, e i clienti lo chiedono solo a chi ne ha ancora (decisione 83; leftovers.test.ts).
 */
export const SOLD: Readonly<Record<CatalogId, readonly [price: Cents, aisle: 'P' | 'F', demand: 3 | 2 | 1]>> = {
  spaghetti: [140, 'P', 3], penne: [110, 'P', 3], rice: [300, 'P', 3], flour: [130, 'P', 2], sugar: [150, 'P', 2], salt: [90, 'P', 2],
  vinegar: [190, 'P', 1], polenta: [230, 'P', 1], couscous: [260, 'P', 1],
  'fresh-milk': [160, 'F', 3], 'lactose-free-milk': [210, 'F', 1], yogurt: [110, 'F', 3], butter: [310, 'F', 2], cream: [190, 'F', 1], mozzarella: [350, 'F', 2],
  ricotta: [240, 'F', 2], eggs: [330, 'F', 3], pudding: [140, 'F', 1], 'fresh-pasta': [390, 'F', 2],
}
/** I flussi della tabella dei tiri: il minuto, la prima mezz'ora, quanti articoli, che cosa serve, in che ordine, da dove, quanti pezzi, il prezzo massimo. */
const [MINUTE, FIRST_HALF_HOUR, HOW_MANY, NEEDED, ORDER, FROM, PIECES, MOST] = [11, 15, 20, 24, 25, 26, 27, 29] as unknown as readonly Stream[]

/** CL-12 e CL-15: 130 persone in un giorno medio, per il numero del giorno; da lunedì, che è il giorno 1. */
const A_DAY = [104, 117, 111, 130, 150, 156, 143]
/** CL-16, la riga «Tutti» e quella del fine settimana: su cento, e l'ora in cui la fascia finisce. */
const ENDS = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24], WEEK = [1, 2, 11, 14, 13, 11, 21, 21, 5, 1], WEEKEND = [1, 2, 10, 13, 9, 17, 28, 14, 4, 2]

export interface Hope { readonly group: number; readonly day: number; readonly at: number }

/** Tutti quelli che un giorno vorrebbero venire (il giorno 1 comincia da 0). */
export function hopesOf(seed: number, day: number): readonly Hope[] {
  const weekday = (day - 1) % 7, bands = weekday < 5 ? WEEK : WEEKEND
  return Array.from({ length: A_DAY[weekday] }, (_, group) => {
    const ticket = pick(100, seed, MINUTE, group, day), band = bands.findIndex((_, i) => ticket < bands.slice(0, i + 1).reduce((a, b) => a + b, 0))
    const from = band === 0 ? 0 : ENDS[band - 1] * 60 * MIN, wide = ENDS[band] * 60 * MIN - from
    return { group, day, at: (day - 1) * DAY + from + pick(wide, seed, MINUTE, group, day, 1) }
  })
}
/** CL-17: chi voleva venire nella mezz'ora prima dell'apertura arriva in un istante a sorte della prima mezz'ora. */
export const putOff = (seed: number, { group, day }: Hope, opening: number): Hope => ({ group, day, at: opening + pick(30 * MIN, seed, FIRST_HALF_HOUR, group, day) })

/**
 * SO-08 con il prezzo uguale al consigliato: 1 ÷ (1 + e^(7 × (1 − 1,17))) fa 0,767. Su mille clienti in fila dal meno generoso, i primi 233
 * non lo prendono.
 */
const REFUSE = 1_000 - Math.round(1_000 / (1 + Math.exp(7 * (1 - 1.17))))
export const agrees = (seed: number, { group, day }: Pick<Hope, 'group' | 'day'>, product: CatalogId): boolean => pick(1_000, seed, MOST, group, day, textId(product)) >= REFUSE

/** Un articolo della lista, e quanti pezzi ne vuole. */
export interface Want { readonly product: CatalogId; readonly units: number }
/**
 * CL-12, CL-39, CL-40, CL-43, CL-144: la lista di uno, da ciò che i clienti chiedono e da ciò che ha un ripiano in sala. Vuota se resta a
 * casa. Uno o due articoli, da uno a tre se in sala ci sono almeno quattro prodotti; di ognuno uno o due pezzi.
 */
export function wantsOf(seed: number, { group, day }: Pick<Hope, 'group' | 'day'>, asked: ReadonlySet<CatalogId>, shown: ReadonlySet<CatalogId>): readonly Want[] {
  // 2,5 volte il peso, su cento: il peso è 13 per il banco frigo e 9 per la dispensa, per la richiesta
  const needs = Object.keys(SOLD).filter((product) => asked.has(product) && pick(40_000, seed, NEEDED, group, day, textId(product)) < (SOLD[product][1] === 'F' ? 13 : 9) * SOLD[product][2] * 1_000)
  const inOrder = needs.map((product) => ({ product, turn: roll(seed, ORDER, group, day, textId(product)) })).sort((a, b) => a.turn - b.turn).map(({ product }) => product)
  const onShelves = shown.size === 0 ? inOrder : inOrder.filter((product) => shown.has(product)), list: CatalogId[] = []
  if (onShelves.length === 0) return []
  for (let place = 0; place <= pick(shown.size >= 4 ? 3 : 2, seed, HOW_MANY, group, day); place++) {
    const among = pick(10, seed, FROM, group, day, place) < 9 ? onShelves : inOrder, next = among.find((product) => !list.includes(product))
    if (next !== undefined) list.push(next)
  }
  return list.map((product) => ({ product, units: 1 + pick(2, seed, PIECES, group, day, textId(product)) }))
}

/** SV-05, SV-06, SV-08: a che livello si è, e con quanti XP e punti, dopo averne presi tanti in tutto. */
export function levelWith(earned: number): { readonly level: number; readonly xp: number; readonly points: number } {
  let level = 1, xp = earned, points = 0
  for (;;) {
    const next = level <= 12 ? 130 + (level - 1) * 170 : 2_000 + (level - 12) * 10
    if (xp < next || level === 300) return { level, xp, points }
    xp -= next
    level++
    points += level % 25 === 0 ? 5 : level % 10 === 0 ? 3 : level % 5 === 0 ? 2 : 1
  }
}
/** Il conto di un giorno come lo tiene il quaderno. */
export interface Tally { receipts: number; income: Cents; goods: Cents; bags: Cents; closing: number; readonly causes: Map<string, number> }
export const newTally = (): Tally => ({ receipts: 0, income: 0, goods: 0, bags: 0, closing: 0, causes: new Map() })
export type Who = Id
