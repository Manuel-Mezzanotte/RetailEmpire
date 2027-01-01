// I numeri del capitolo 4, «I clienti».
import type { CatalogId, PerMille, Time } from '../../shared/basics'
import type { ProductModel } from '../../shared/catalog'
import { hours, minutes } from './time'

/** Quante persone vorrebbero venire in un giorno medio, finché non ci sono gli abitanti. */
export const PEOPLE_A_DAY = 130                                         // CL-12
/** Quante ne vengono in ogni giorno della settimana, da lunedì, in millesimi di un giorno medio. */
export const WEEKDAYS: readonly PerMille[] = [800, 900, 850, 1_000, 1_150, 1_200, 1_100]   // CL-15
/** Da questo giorno della settimana, contato da lunedì che è 0, valgono le ore del sabato e della domenica. */
export const WEEKEND_FROM = 5                                           // CL-16
/** A che ora vorrebbero venire: su cento, quanti dalla fine della fascia prima fino a quest'ora. È la riga «Tutti». */
export const VISIT_HOURS: readonly { readonly until: Time; readonly weekday: number; readonly weekend: number }[] = [   // CL-16
  { until: hours(6), weekday: 1, weekend: 1 }, { until: hours(8), weekday: 2, weekend: 2 }, { until: hours(10), weekday: 11, weekend: 10 },
  { until: hours(12), weekday: 14, weekend: 13 }, { until: hours(14), weekday: 13, weekend: 9 }, { until: hours(16), weekday: 11, weekend: 17 },
  { until: hours(18), weekday: 21, weekend: 28 }, { until: hours(20), weekday: 21, weekend: 14 }, { until: hours(22), weekday: 5, weekend: 4 },
  { until: hours(24), weekday: 1, weekend: 2 },
]

/** Quanto pesa ogni reparto, in millesimi: più pesa, più spesso serve. */
export const DEPARTMENT_WEIGHTS: Readonly<Record<CatalogId, number | undefined>> = {   // CL-44
  'dept-chilled': 13_000, 'dept-drinks': 10_000, 'dept-bakery': 10_000, 'dept-pantry': 9_000, 'dept-vegetables': 9_000, 'dept-breakfast': 8_000,
  'dept-fruit': 8_000, 'dept-canned-goods': 7_000, 'dept-snacks': 7_000, 'dept-meat-fish': 6_000, 'dept-deli': 6_000, 'dept-frozen': 5_000,
  'dept-household': 4_000, 'dept-personal-care': 4_000, 'dept-pets': 2_000, 'dept-clothing': 120, 'dept-diy-garden': 120, 'dept-stationery': 100,
  'dept-kitchenware': 100, 'dept-toys': 80, 'dept-sports': 40, 'dept-furniture': 25, 'dept-electronics': 20, 'dept-appliances': 12,
}
export const DEMAND: Readonly<Record<ProductModel['demand'], number>> = { high: 3, medium: 2, low: 1 }   // CL-45
/** Un prodotto che pesa così, in millesimi, serve ogni volta: la probabilità su cento è 2,5 volte il peso. */
export const ALWAYS_NEEDED = 40_000                                     // CL-144

/** La lista dei primi giorni: al massimo due articoli, metà delle volte uno. Su dieci, nove si scelgono fra ciò che ha un ripiano. */
export const FIRST_LIST = { items: 2, fromShelves: 9, outOf: 10 } as const   // CL-40
/** Con almeno tanti prodotti che hanno un ripiano in sala la lista si allunga: al massimo tre articoli, un terzo delle volte ciascuno. */
export const LONGER_LIST = { products: 4, items: 3 } as const           // CL-12
/** Di ogni articolo si vogliono al massimo tanti pezzi: metà delle volte uno, metà due. */
export const MOST_UNITS = 2                                             // CL-12

/** Chi voleva venire in questo tempo prima dell'apertura arriva, a caso, in altrettanto tempo dopo. */
export const HALF_HOUR: Time = minutes(30)                              // CL-17
/** Quanti clienti diversi ci sono: si presentano a turno. */
export const LOOKS = 20                                                 // AS-81

/** I gesti di un cliente: il primo pezzo di un articolo, ognuno degli altri, in più dietro un'anta a battente; accorgersi che manca, o che costa troppo. */
export const CUSTOMER_TIMES = { first: minutes(1.5), more: minutes(0.25), swingDoor: minutes(1.5), miss: minutes(1) } as const   // CL-61, CL-59
