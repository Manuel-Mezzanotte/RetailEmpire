// I numeri di chi abita intorno (capitolo 4): le zone, i profili, quando vengono e in quanti. Ciò che mettono in lista è in customers.ts.
import type { Cents, PerMille, Time } from '../../shared/basics'
import type { Profile, Travel } from '../../shared/visitors'
import { hours, minutes } from './time'

/** La riga di una zona. `travel`: su cento visite, con che mezzo. Sotto `nobody` di attrattiva non viene nessuno, da `everybody` vengono tutti. */
interface Zone {
  readonly id: string
  readonly travel: Readonly<Record<Travel, number>>
  readonly nobody: number; readonly everybody: number
}
/** Vicini, Quartiere, Dintorni e Lontani: dalla più vicina, come le colonne di `GROUPS`. */
export const ZONES: readonly Zone[] = [                                 // CL-03
  { id: 'nextDoor', travel: { foot: 90, bike: 7, motorcycle: 0, car: 3 }, nobody: 0, everybody: 60 },
  { id: 'quarter', travel: { foot: 50, bike: 10, motorcycle: 5, car: 35 }, nobody: 50, everybody: 88 },
  { id: 'surroundings', travel: { foot: 3, bike: 3, motorcycle: 4, car: 90 }, nobody: 60, everybody: 96 },
  { id: 'distant', travel: { foot: 0, bike: 0, motorcycle: 2, car: 98 }, nobody: 70, everybody: 104 },
]

/** I profili con cui si nasce: abituale si diventa (CL-10). */
export type BornProfile = Exclude<Profile, 'regular'>
/**
 * Com'è chi ha quel profilo. `every`: ogni quanti giorni vorrebbe venire; `items`, `budget`: da quanti a quanti;
 * `pace`: il passo, in millesimi di quello del proprietario; `people`: su cento visite, quante in uno, in due, in tre…
 */
interface ProfileNumbers {
  readonly every: number
  readonly items: readonly [least: number, most: number]
  readonly budget: readonly [least: Cents, most: Cents]
  readonly patience: Time
  readonly pace: PerMille
  readonly people: readonly number[]
}
export const PROFILE_NUMBERS: Readonly<Record<BornProfile, ProfileNumbers>> = {   // CL-05
  student: { every: 10, items: [2, 4], budget: [800, 2_000], patience: minutes(50), pace: 1_100, people: [80, 20] },
  worker: { every: 10, items: [3, 6], budget: [1_200, 4_000], patience: minutes(40), pace: 1_200, people: [100] },
  family: { every: 10, items: [7, 12], budget: [6_000, 18_000], patience: minutes(60), pace: 900, people: [0, 60, 30, 10] },
  senior: { every: 7, items: [3, 8], budget: [2_000, 6_000], patience: minutes(75), pace: 700, people: [75, 25] },
  wealthy: { every: 14, items: [6, 14], budget: [10_000, 40_000], patience: minutes(50), pace: 1_000, people: [60, 40] },
  visitor: { every: 28, items: [1, 4], budget: [1_500, 6_000], patience: minutes(45), pace: 900, people: [65, 35] },
  techFan: { every: 56, items: [1, 3], budget: [20_000, 150_000], patience: minutes(60), pace: 1_000, people: [75, 25] },
}
/** Su cento gruppi, quanti lasciano tutto se manca un essenziale, quanti accettano un prodotto simile, quanti comprano d'impulso. */
export const REACTIONS: Readonly<Record<BornProfile, { readonly leavesAll: number; readonly takesSimilar: number; readonly buysOnImpulse: number }>> = {   // CL-06
  student: { leavesAll: 25, takesSimilar: 80, buysOnImpulse: 30 },
  worker: { leavesAll: 45, takesSimilar: 60, buysOnImpulse: 15 },
  family: { leavesAll: 35, takesSimilar: 60, buysOnImpulse: 25 },
  senior: { leavesAll: 50, takesSimilar: 35, buysOnImpulse: 10 },
  wealthy: { leavesAll: 40, takesSimilar: 40, buysOnImpulse: 25 },
  visitor: { leavesAll: 15, takesSimilar: 75, buysOnImpulse: 50 },
  techFan: { leavesAll: 70, takesSimilar: 30, buysOnImpulse: 15 },
}
/** Ciò che per un profilo pesa di più, e quante volte tanto. La regola di ogni voce è quella che la conta. */
export const WEIGHS_MORE = {                                            // CL-07
  times: 2,
  on: { student: 'prices', worker: 'queue', family: 'parking', senior: 'walking', wealthy: 'shopCare', visitor: 'impulseAtEntrance', regular: 'favouriteDepartment', techFan: 'missingTech' },
} as const

/**
 * Quanti gruppi di ogni profilo abitano in ogni zona, nell'ordine di `ZONES`. I gruppi sono numerati da 0 seguendo questa tabella, una riga dopo
 * l'altra (regole.md, 4): cambiare un numero, o l'ordine, darebbe un altro profilo a chi è già venuto in una partita salvata.
 */
export const GROUPS: readonly (readonly [profile: BornProfile, inEachZone: readonly number[]])[] = [   // CL-08
  ['student', [170, 300, 210, 105]],
  ['worker', [220, 465, 520, 335]],
  ['family', [140, 405, 1_090, 1_785]],
  ['senior', [205, 210, 145, 70]],
  ['wealthy', [55, 150, 365, 660]],
  ['visitor', [392, 476, 448, 672]],
  ['techFan', [0, 165, 450, 740]],
]
/** Due gruppi dello stesso profilo: la pazienza dell'uno può essere più lunga, o più corta, di tanto. */
export const PATIENCE_SPREAD: PerMille = 200                            // CL-09

/** Quante ne vorrebbero venire in ogni giorno della settimana, da lunedì, in millesimi di un giorno medio. */
export const WEEKDAYS: readonly PerMille[] = [800, 900, 850, 1_000, 1_150, 1_200, 1_100]   // CL-15
/** Da questo giorno della settimana, contato da lunedì che è 0, valgono le ore del sabato e della domenica. */
export const WEEKEND_FROM = 5                                           // CL-16
/** Le famiglie, il sabato e la domenica. */
export const FAMILY_WEEKEND: PerMille = 1_250                           // CL-15
/** Nei primi giorni di apertura il negozio incuriosisce chi abita accanto, cioè la prima zona: di tanto crescono le sue visite possibili. */
export const NEW_SHOP = { days: 7, nextDoor: 1_250 } as const           // CL-146

/** Le fasce del giorno: fino a che ora arriva ognuna. */
export const DAY_BANDS: readonly Time[] = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24].map(hours)   // CL-16
/** Su cento visite possibili, quante in ogni fascia: dal lunedì al venerdì ogni profilo ha la sua riga… */
export const WEEKDAY_HOURS: Readonly<Record<BornProfile, readonly number[]>> = {   // CL-16
  student: [1, 2, 6, 8, 20, 20, 18, 14, 8, 3],
  worker: [1, 4, 5, 5, 30, 6, 14, 27, 6, 2],
  family: [0, 1, 10, 14, 6, 10, 28, 26, 4, 1],
  senior: [0, 3, 36, 32, 6, 8, 11, 4, 0, 0],
  wealthy: [0, 1, 8, 22, 10, 13, 22, 18, 5, 1],
  visitor: [2, 2, 9, 15, 16, 14, 17, 15, 7, 3],
  techFan: [0, 0, 5, 10, 14, 15, 24, 25, 6, 1],
}
/** …il sabato e la domenica ce n'è una sola. */
export const WEEKEND_HOURS: readonly number[] = [1, 2, 10, 13, 9, 17, 28, 14, 4, 2]   // CL-16

/** 💡 Finché non la si calcola l'attrattiva è questa per tutti: quella del Negozietto di SO-75 (docs/fasi/fase-2.md, 6). La toglie il giro 3. */
export const PROVISIONAL_ATTRACTION = 52                                // CL-18
