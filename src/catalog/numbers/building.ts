// I numeri del capitolo 2, «Costruire»: l'isolato e il lotto di partenza. `lot` traduce le caselle dei disegni, che si contano dal lotto.
import { lot, type CatalogId, type Cell, type Cents, type Edge, type Portion, type Time } from '../../shared/basics'
import { hours, minutes } from './time'

/** Un rettangolo di caselle: la prima in alto a sinistra, quante verso est e quante verso sud. */
export interface Area { readonly at: Cell; readonly width: number; readonly depth: number }
export interface Lot extends Area { readonly number: number; readonly model: CatalogId | null }
/** Un'apertura, o un pezzo di muro: la voce di struttura.csv e il suo bordo più a nord o più a ovest. */
export interface Opening { readonly piece: CatalogId; readonly edge: Edge }

/** Le righe dell'isolato. Sotto ci sono il marciapiede pubblico e la strada. */
export const BLOCK_ROWS = 84                                            // CO-14
/** I livelli di un edificio: il piano terra e quattro sopra. */
export const FLOORS = 5                                                 // CO-94

const ground = (col: number, row: number): Cell => ({ col, row, floor: 0 })
/** Gli otto terreni: il numero è anche il posto nell'elenco. Lo 0 è quello di partenza, che non si compra. */
export const LOTS: readonly Lot[] = [                                   // CO-14
  { number: 0, model: null, at: lot(1, 1), width: 24, depth: 18 },
  { number: 1, model: 'lot-small', at: ground(37, 67), width: 12, depth: 18 },
  { number: 2, model: 'lot-small', at: ground(73, 67), width: 12, depth: 18 },
  { number: 3, model: 'lot-medium', at: ground(37, 37), width: 24, depth: 30 },
  { number: 4, model: 'lot-medium', at: ground(61, 37), width: 24, depth: 30 },
  { number: 5, model: 'lot-large', at: ground(1, 37), width: 36, depth: 48 },
  { number: 6, model: 'lot-large', at: ground(85, 37), width: 36, depth: 48 },
  { number: 7, model: 'lot-extra-large', at: ground(1, 1), width: 120, depth: 36 },
]

/**
 * Che cosa c'è già nel lotto quando si comincia. Sala e retro hanno muri pieni verso l'esterno e divisori fra loro, tranne dove
 * c'è un'apertura. Lo scarico è all'aperto: di muri ha solo quelli dell'edificio.
 */
export const START_PLAN = {                                             // CO-07, CO-08, CO-09
  rooms: [
    { use: 'sales', at: lot(2, 2), width: 12, depth: 10 },
    { use: 'back', at: lot(14, 2), width: 7, depth: 5 },
    { use: 'dock', at: lot(14, 7), width: 7, depth: 5 },
  ],
  /** I sei posti dei colli, nell'ordine di `dock` nella vista. */
  crates: [lot(17, 9), lot(18, 9), lot(19, 9), lot(17, 10), lot(18, 10), lot(19, 10)],
  sidewalk: { at: lot(2, 12), width: 19, depth: 2 },
  /** Il vialetto a piedi, dal marciapiede alla strada. */
  path: { at: lot(14, 14), width: 2, depth: 5 },
  parking: [
    { at: lot(2, 14), width: 3, depth: 5 }, { at: lot(5, 14), width: 3, depth: 5 },
    { at: lot(8, 14), width: 3, depth: 5 }, { at: lot(11, 14), width: 3, depth: 5 },
  ],
  truckWay: { at: lot(21, 7), width: 4, depth: 12 },
  openings: [
    { piece: 'structure-door', edge: { ...lot(11, 12), side: 'north' } },            // l'ingresso dei clienti
    { piece: 'structure-interior-door', edge: { ...lot(14, 3), side: 'west' } },     // la porta fra sala e retro, in due pezzi
    { piece: 'structure-interior-door', edge: { ...lot(14, 4), side: 'west' } },
    { piece: 'structure-door', edge: { ...lot(16, 7), side: 'north' } },             // il portone fra retro e scarico
  ],
} as const satisfies {
  readonly rooms: readonly (Area & { readonly use: 'sales' | 'back' | 'dock' })[]; readonly crates: readonly Cell[]; readonly sidewalk: Area
  readonly path: Area; readonly parking: readonly Area[]; readonly truckWay: Area; readonly openings: readonly Opening[]
}
/** Il settimo posto dello scarico, solo per l'ultimo collo di buste: per terra, nell'angolo accanto agli altri sei. */
export const EXTRA_CRATE: Cell = lot(20, 11)                              // ME-43, ME-113

/** Le porzioni con cui l'edificio cresce o si rimpicciolisce: il lato, in caselle. */
export const PORTIONS: readonly Portion[] = [1, 3, 6]                    // CO-23

/** Ciò che c'è già nel lotto e non si compra ancora: posto auto, marciapiede, casella di edificio, divisorio, porta interna. Ognuno esce quando si costruisce la sua regola. */
export const NOT_SOLD_YET: readonly CatalogId[] = [                     // CO-23, CO-38, CO-81
  'parking-space', 'sidewalk', 'structure-floor', 'structure-partition', 'structure-interior-door',
]

/** Quanto ci mette ad arrivare un arredo, dal prezzo pagato: vale la prima riga che comincia da quel prezzo o da meno. */
export const DELIVERY_TIMES: readonly { readonly from: Cents; readonly time: Time }[] = [   // CO-56
  { from: 1_500_000, time: hours(8) }, { from: 250_000, time: hours(4) }, { from: 50_000, time: hours(2) }, { from: 0, time: hours(1) },
]

/** Quanto si recupera vendendo un arredo, in millesimi del prezzo pagato: di solito, e per un pezzo di edificio o di piazzale. */
export const RESALE = 300                                              // CO-70
export const BUILDING_RESALE = 800                                     // CO-35

/** Quanto ci mette chi si sposta per fare posto a una posa: un terzo di secondo vero. Le regole lo contano già arrivato. */
export const STEP_ASIDE: Time = minutes(1 / 3)                          // CO-124; formati.md, 4
