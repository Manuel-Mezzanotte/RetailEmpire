// I numeri e i nomi del capitolo 3, «La merce».
import type { CatalogId, PerMille, Time } from '../../shared/basics'
import { hours, minutes } from './time'

/** Le buste di carta delle casse: l'unico materiale di cui parlano le regole. */
export const PAPER_BAGS: CatalogId = 'paper-bags'                        // ME-111

/** Quanto ci mette ad arrivare la merce di ogni reparto. `null` sono i materiali, che un reparto non ce l'hanno: viaggiano con la spesa. */
export const ARRIVAL_TIMES: readonly { readonly time: Time; readonly departments: readonly (CatalogId | null)[] }[] = [   // ME-26
  {
    time: hours(2), departments: [
      'dept-pantry', 'dept-canned-goods', 'dept-breakfast', 'dept-snacks', 'dept-drinks', 'dept-fruit', 'dept-vegetables', 'dept-chilled', 'dept-frozen',
      'dept-bakery', 'dept-deli', 'dept-meat-fish', null,
    ],
  },
  { time: hours(4), departments: ['dept-household', 'dept-personal-care', 'dept-pets', 'dept-stationery', 'dept-toys', 'dept-clothing', 'dept-kitchenware'] },
  { time: hours(8), departments: ['dept-electronics', 'dept-appliances', 'dept-furniture', 'dept-sports', 'dept-diy-garden'] },
]

/** Quanto durano i gesti di chi porta la merce, per chi lavora al ritmo del 100%. Le ante che girano le dice il catalogo, `swingDoors`. */
export const CARRY_TIMES = {                                             // ME-63
  /** Prendere, o posare nel retro, in ogni punto in cui ci si ferma: a collo o parte di collo. */
  crate: minutes(1),
  /** Sistemare un ripiano in sala: un tempo fisso, più un tanto ogni `bulk` di ingombro, per eccesso. */
  shelf: minutes(0.5), each: minutes(1), bulk: 500,
  /** In più per ogni ripiano dietro un'anta che gira, sia per sistemare sia per riportare indietro. */
  swingDoor: minutes(1.5),
} as const

/** Quanti colli si portano a mano in un viaggio, anche di prodotti diversi. Un ingombrante si porta da solo (ME-96). */
export const CARRIED_BY_HAND = 2                                         // ME-58

/** Un punto a terra, in metri. */
interface Point { readonly x: number; readonly z: number }
/** Un pezzo dritto della via del camion, e quanto ci mette a farlo. */
export interface Drive { readonly from: Point; readonly to: Point; readonly lasts: Time }
/** Dove svolta, sulla corsia nord della strada, e dove si ferma, a metà del suo passaggio: accanto ai sei posti dei colli. */
const TURN: Point = { x: 70, z: 88.25 }
export const TRUCK_STOP: Point = { x: 70, z: 75.5 }                      // negozio-3d.md, 4.5
/**
 * La via del camion, che nella fase 1 è sempre la stessa: viene da est, svolta ed entra; poi esce in retromarcia e prosegue verso ovest.
 * *Perché ogni pezzo ha i suoi minuti:* sulla strada va a 50 all'ora, nel piazzale a 15. Dentro ci sono anche le frenate, le porte che si
 * aprono e si chiudono, e il tempo di cambiare verso.
 */
export const TRUCK_WAY: { readonly comes: readonly Drive[]; readonly goes: readonly Drive[] } = {   // negozio-3d.md, 4.5
  comes: [{ from: { x: 140, z: TURN.z }, to: TURN, lasts: minutes(8) }, { from: TURN, to: TRUCK_STOP, lasts: minutes(5) }],
  goes: [{ from: TRUCK_STOP, to: TURN, lasts: minutes(9) }, { from: TURN, to: { x: -20, z: TURN.z }, lasts: minutes(10) }],
}
/** Quanto resta fermo dopo aver scaricato l'ultimo collo. */
export const TRUCK_STAY = minutes(10)                                    // negozio-3d.md, 4.5

/** Il minimo e il massimo nel retro finché il giocatore non li cambia: quanta parte dei moduli assegnati. */
export const STOCK_LIMITS: { readonly min: PerMille; readonly max: PerMille } = { min: 200, max: 800 }   // ME-67
