// I numeri del capitolo 7, «Lo sviluppo».

export const LAST_LEVEL = 300                                           // SV-05
/** L'esperienza che serve per passare dal livello 1 al 2, e quanta in più per ogni livello dopo: fino a questo, e da quello dopo in poi. */
export const LEVEL_XP = { first: 130, steepUntil: 12, steep: 170, gentle: 10 } as const   // SV-05
/** Quanta esperienza dà ogni cosa che ne dà. */
export const XP_FROM = { receipt: 2, firstPurchase: 3 } as const        // SV-01, SV-03
/** I punti di un livello: vale la prima riga di cui è un multiplo. */
export const LEVEL_POINTS = [{ every: 25, points: 5 }, { every: 10, points: 3 }, { every: 5, points: 2 }, { every: 1, points: 1 }] as const   // SV-06
