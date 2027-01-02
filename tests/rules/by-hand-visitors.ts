// I clienti del quaderno: chi vorrebbe venire, con che lista e quanto accetta, rifatti da capo leggendo i capitoli 4 e 5 e copiando i numeri
// a mano. Dal gioco si prendono solo i dadi (docs/tecnica/regole.md, 4), perché la sorte dev'essere la stessa.
import { pick, roll, textId, type Stream } from '../../src/shared/dice'
import type { CatalogId, Cents } from '../../src/shared/basics'
import { SOLD_NOW } from './by-hand'

/** Un minuto di gioco, e un giorno. */
export const MIN = 1_000, DAY = 1_440 * MIN
/** Il prezzo consigliato in centesimi, il reparto e la richiesta, dalle righe di docs/catalogo/prodotti.csv che oggi si vendono. */
export const SOLD: Readonly<Record<CatalogId, readonly [price: Cents, aisle: keyof typeof AISLES, demand: number]>> = Object.fromEntries(
  SOLD_NOW.map(({ id, prezzo, reparto, richiesta }) => [id, [Math.round(Number(prezzo) * 100), reparto.replace('dept-', '') as keyof typeof AISLES, { alta: 3, media: 2, bassa: 1 }[richiesta]!]]))
/** CL-44: quanto pesa ogni reparto, e chi lo preferisce; solo quelli che oggi hanno qualcosa in vendita. */
const AISLES = {
  'chilled': [13, ['senior']], 'drinks': [10, ['student', 'worker', 'visitor']], 'pantry': [9, ['senior']], 'breakfast': [8, []], 'canned-goods': [7, []], 'snacks': [7, ['student', 'visitor']],
} as const satisfies Readonly<Record<string, readonly [weight: number, liked: readonly string[]]>>
/** CL-43: il peso di un prodotto, per la richiesta (CL-45), e per 4 se il profilo preferisce il reparto. */
const weighs = (product: CatalogId, who: string): number => { const [, aisle, demand] = SOLD[product], [weight, liked] = AISLES[aisle]; return weight * demand * ((liked as readonly string[]).includes(who) ? 4 : 1) }
/** CL-38: la famiglia di un prodotto, cioè il nodo che la apre. */
const FAMILIES = new Map(SOLD_NOW.map(({ id, nodo }) => [id, nodo]))
export const familyOf = (product: CatalogId): string => FAMILIES.get(product)!
/** I flussi della tabella dei tiri, con i numeri di regole.md, 4. */
const LOOK = 2, COMES = 10, MINUTE = 11, PEOPLE = 13, THRESHOLD = 14, FIRST_HALF_HOUR = 15, HOW_MANY = 20, BIG_SHOP = 21, BUDGET = 22, ANYWAY = 23, NEEDED = 24, ORDER = 25, FROM = 26, PIECES = 27, MATTERS = 28, MOST = 29
const draw = (n: number, seed: number, stream: number, ...about: readonly number[]): number => pick(n, seed, stream as unknown as Stream, ...about as [number])
/** Quale riga esce, se ognuna ha tante probabilità su cento. */
const outOf100 = (chances: readonly number[], ...about: Parameters<typeof draw> extends [number, ...infer Rest] ? Rest : never): number => { const ticket = draw(100, ...about); return chances.findIndex((_, i) => ticket < chances.slice(0, i + 1).reduce((a, b) => a + b, 0)) }

/**
 * CL-05, CL-08 e CL-16, profilo per profilo: quanti gruppi in ogni zona (Vicini, Quartiere, Dintorni, Lontani), ogni quanti giorni, da quanti a
 * quanti articoli, da quanti a quanti euro, il passo su cento, in quanti sono su cento visite, e le ore dal lunedì al venerdì.
 */
const PROFILES = {
  student: { homes: [170, 300, 210, 105], every: 10, items: [2, 4], euros: [8, 20], pace: 110, people: [80, 20], hours: [1, 2, 6, 8, 20, 20, 18, 14, 8, 3] },
  worker: { homes: [220, 465, 520, 335], every: 10, items: [3, 6], euros: [12, 40], pace: 120, people: [100], hours: [1, 4, 5, 5, 30, 6, 14, 27, 6, 2] },
  family: { homes: [140, 405, 1_090, 1_785], every: 10, items: [7, 12], euros: [60, 180], pace: 90, people: [0, 60, 30, 10], hours: [0, 1, 10, 14, 6, 10, 28, 26, 4, 1] },
  senior: { homes: [205, 210, 145, 70], every: 7, items: [3, 8], euros: [20, 60], pace: 70, people: [75, 25], hours: [0, 3, 36, 32, 6, 8, 11, 4, 0, 0] },
  wealthy: { homes: [55, 150, 365, 660], every: 14, items: [6, 14], euros: [100, 400], pace: 100, people: [60, 40], hours: [0, 1, 8, 22, 10, 13, 22, 18, 5, 1] },
  visitor: { homes: [392, 476, 448, 672], every: 28, items: [1, 4], euros: [15, 60], pace: 90, people: [65, 35], hours: [2, 2, 9, 15, 16, 14, 17, 15, 7, 3] },
  techFan: { homes: [0, 165, 450, 740], every: 56, items: [1, 3], euros: [200, 1_500], pace: 100, people: [75, 25], hours: [0, 0, 5, 10, 14, 15, 24, 25, 6, 1] },
} as const
type Who = keyof typeof PROFILES
/** Di ogni gruppo il profilo e la zona, contata da 0: in fila, una riga dopo l'altra (CL-08). */
const HOMES: readonly { readonly who: Who; readonly zone: number }[] = (Object.keys(PROFILES) as Who[]).flatMap((who) => PROFILES[who].homes.flatMap((many, zone) => Array.from({ length: many }, () => ({ who, zone }))))
/** CL-15: il numero del giorno, su cento; da lunedì, che è il giorno 1. */
const A_DAY = [80, 90, 85, 100, 115, 120, 110]
/** CL-16: l'ora in cui finisce ogni fascia, e la riga del sabato e della domenica. */
const ENDS = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24], WEEKEND = [1, 2, 10, 13, 9, 17, 28, 14, 4, 2]
/** L'attrattiva dei giri 1 e 2 è sempre 52 (docs/fasi/fase-2.md, 6), e i due numeri di ogni zona sono in CL-03. */
const ATTRACTION = 52, ZONES = [[0, 60], [50, 88], [60, 96], [70, 104]]
const weekdayOf = (day: number): number => (day - 1) % 7

/** AS-82: il numero da cui vengono viso e vestiti. */
export const looksLike = (seed: number, group: number): number => roll(seed, LOOK as unknown as Stream, group)
/** CL-05: quanto dura un passo, in millesimi di minuto. Il proprietario ne fa 2,5 al minuto. */
export const stepOf = (group: number): number => Math.round(400 / (PROFILES[HOMES[group].who].pace / 100))
/** CL-05: in quanti sono oggi. */
export const manyOf = (seed: number, { group, day }: Pick<Hope, 'group' | 'day'>): number => 1 + outOf100(PROFILES[HOMES[group].who].people, seed, PEOPLE, group, day)

export interface Hope { readonly group: number; readonly day: number; readonly at: number }

/**
 * CL-15, CL-16, CL-18, CL-146: chi un giorno vorrebbe venire, e ne vale la pena (il giorno 1 comincia da 0). `isNew`: il negozio non ha ancora finito
 * sette giorni di apertura, e i Vicini vengono un quarto di più.
 */
export function hopesOf(seed: number, day: number, isNew: boolean): readonly Hope[] {
  const weekday = weekdayOf(day)
  return HOMES.flatMap(({ who, zone }, group) => {
    const { every, hours } = PROFILES[who], more = (who === 'family' && weekday >= 5 ? 1.25 : 1) * (isNew && zone === 0 ? 1.25 : 1)
    if (draw(every * 1_000, seed, COMES, group, day) >= A_DAY[weekday] * 10 * more) return []
    const [nobody, everybody] = ZONES[zone]
    if (draw((everybody - nobody) * 1_000, seed, THRESHOLD, group, day) >= (ATTRACTION - nobody) * 1_000) return []
    const band = outOf100(weekday < 5 ? hours : WEEKEND, seed, MINUTE, group, day), from = band === 0 ? 0 : ENDS[band - 1] * 60 * MIN, wide = ENDS[band] * 60 * MIN - from
    return [{ group, day, at: (day - 1) * DAY + from + draw(wide, seed, MINUTE, group, day, 1) }]
  })
}
/** CL-17: chi voleva venire nella mezz'ora prima dell'apertura arriva in un istante a sorte della prima mezz'ora. */
export const putOff = (seed: number, { group, day }: Hope, opening: number): Hope => ({ group, day, at: opening + draw(30 * MIN, seed, FIRST_HALF_HOUR, group, day) })

/** SO-08 e SO-09: di quanto si sposta la metà che accetta, secondo quanto gli importa e chi è. */
const SHIFTS = { essential: 0.4, normal: 0, optional: -0.1 }, LEANS: Readonly<Record<Who, number>> = { student: -0.08, senior: -0.03, worker: 0, family: 0, techFan: 0.03, visitor: 0.05, wealthy: 0.15 }
/**
 * SO-08, nel Medio: a tanti centesimi, fra i mille clienti in fila dal meno generoso, lo prende chi sta dopo quelli che rinunciano. `like`: il
 * prodotto che cercava, perché di uno simile accetta la stessa parte del consigliato (CL-52).
 */
export function pays(seed: number, { group, day }: Pick<Hope, 'group' | 'day'>, { product: like, matters }: Pick<Want, 'product' | 'matters'>, product = like, price = SOLD[product][0]): boolean {
  const quota = 1 / (1 + Math.exp(7 * (price / SOLD[product][0] - 1.17 - SHIFTS[matters] - LEANS[HOMES[group].who])))
  return draw(1_000, seed, MOST, group, day, textId(like)) >= 1_000 - Math.round(1_000 * quota)
}
/** CL-06: su cento gruppi di ogni profilo, quanti lasciano tutto se manca un essenziale, e quanti accettano un prodotto simile. */
const LEAVE_ALL: Readonly<Record<Who, number>> = { student: 25, worker: 45, family: 35, senior: 50, wealthy: 40, visitor: 15, techFan: 70 }
const TAKE_SIMILAR: Readonly<Record<Who, number>> = { student: 80, worker: 60, family: 60, senior: 35, wealthy: 40, visitor: 75, techFan: 30 }
const isSuch = (table: Readonly<Record<Who, number>>, stream: number) => (seed: number, group: number): boolean => draw(1_000, seed, stream, group) < table[HOMES[group].who] * 10
export const leavesAll = isSuch(LEAVE_ALL, 4), takesSimilar = isSuch(TAKE_SIMILAR, 5)
/** CL-06, CL-56, CL-57: su cento gruppi, quanti comprano d'impulso; dove vale il doppio sono il doppio, e sono ancora quelli più qualcun altro. */
const ON_IMPULSE: Readonly<Record<Who, number>> = { student: 30, worker: 15, family: 25, senior: 10, wealthy: 25, visitor: 50, techFan: 15 }
export const buysOnImpulse = (seed: number, group: number, isTwice: boolean): boolean => draw(1_000, seed, 6, group) < ON_IMPULSE[HOMES[group].who] * (isTwice ? 20 : 10)
export const isVisitor = (group: number): boolean => HOMES[group].who === 'visitor'
/** I prodotti segnati `impulso` in prodotti.csv, fra quelli che si vendono. */
export const TEMPTING = new Set(SOLD_NOW.filter(({ dati }) => dati.includes('impulso=sì')).map(({ id }) => id))
/** I prodotti che si somigliano (`simili` in prodotti.csv), fra quelli che si vendono. Gli altri sono soli. */
const KINDS = new Map(SOLD_NOW.map(({ id, dati }) => [id, /simili=([\w-]+)/.exec(dati)?.[1] ?? id]))
export const alike = (product: CatalogId): readonly CatalogId[] => [...KINDS.keys()].filter((one) => one !== product && KINDS.get(one) === KINDS.get(product))

/** Un articolo della lista: quanti pezzi ne vuole, e quanto gli importa. */
export interface Want { readonly product: CatalogId; readonly units: number; readonly matters: 'essential' | 'normal' | 'optional' }
/** Se sono ancora i primi sette giorni di apertura, e se è già entrato negli ultimi 28 (CL-40, CL-145). */
export interface When { readonly isNew: boolean; readonly knows: boolean }
/**
 * CL-39…48, CL-144, CL-145: la lista di uno, da ciò che i clienti chiedono e da ciò che ha un ripiano in sala. Vuota se resta a casa. Di
 * elettronica ed elettrodomestici non c'è ancora niente: gli appassionati di tecnologia non partono (CL-21).
 */
export function wantsOf(seed: number, { group, day }: Pick<Hope, 'group' | 'day'>, asked: ReadonlySet<CatalogId>, shown: ReadonlySet<CatalogId>, { isNew, knows }: When): readonly Want[] {
  const { who } = HOMES[group]
  if (who === 'techFan') return []
  // 2,5 volte il peso, su cento
  const needs = Object.keys(SOLD).filter((product) => asked.has(product) && draw(40_000, seed, NEEDED, group, day, textId(product)) < weighs(product, who) * 1_000)
  const inOrder = needs.map((product) => ({ product, turn: roll(seed, ORDER as unknown as Stream, group, day, textId(product)) })).sort((a, b) => a.turn - b.turn).map(({ product }) => product)
  const onShelves = isNew && shown.size === 0 ? inOrder : inOrder.filter((product) => shown.has(product)), list: CatalogId[] = []
  if (inOrder.length === 0) return []
  if (onShelves.length === 0 && (isNew || knows || draw(2, seed, ANYWAY, group, day) === 1)) return []
  for (let place = 0; place < howMany(seed, { group, day }, shown.size, isNew); place++) {
    const sure = isNew ? draw(10, seed, FROM, group, day, place) < 9 : draw(100, seed, FROM, group, day, place) < 85
    const next = (sure && onShelves.length > 0 ? onShelves : inOrder).find((product) => !list.includes(product))
    if (next !== undefined) list.push(next)
  }
  return list.map((product, place) => ({
    // di bevande il doppio; il forno non si vende ancora
    product, units: (1 + outOf100(SOLD[product][0] < 300 ? [45, 35, 15, 5] : [85, 15], seed, PIECES, group, day, textId(product))) * (SOLD[product][1] === 'drinks' ? 2 : 1),
    matters: place === 0 ? 'essential' : (['essential', 'normal', 'optional'] as const)[outOf100([20, 45, 35], seed, MATTERS, group, day, textId(product))],
  }))
}
/** CL-40, CL-41, CL-42: quanti articoli, al massimo. */
function howMany(seed: number, { group, day }: Pick<Hope, 'group' | 'day'>, products: number, isNew: boolean): number {
  if (isNew) return 1 + draw(2, seed, HOW_MANY, group, day)
  const { who } = HOMES[group], isBig = who === 'family' && draw(5, seed, BIG_SHOP, group, day) < (weekdayOf(day) >= 5 ? 3 : 1), [least, most] = isBig ? [14, 24] : PROFILES[who].items
  const share = Math.min(1_000, 400 + Math.floor(600 * Math.sqrt(products / 240))), items = Math.round(((least + draw(most - least + 1, seed, HOW_MANY, group, day)) * share) / 1_000)
  return Math.max(1, products < 12 ? Math.min(items, Math.ceil(products / 2)) : items)
}
/** CL-49: quanto ha con sé, in euro interi; se la lista costa di più, quel costo e il 10%, all'euro sopra. */
export function purseOf(seed: number, { group, day }: Pick<Hope, 'group' | 'day'>, list: readonly Want[]): Cents {
  const [least, most] = PROFILES[HOMES[group].who].euros, has = (least + draw(most - least + 1, seed, BUDGET, group, day)) * 100, cost = list.reduce((sum, { product, units }) => sum + units * SOLD[product][0], 0)
  return cost > has ? Math.ceil((cost * 11) / 1_000) * 100 : has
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
