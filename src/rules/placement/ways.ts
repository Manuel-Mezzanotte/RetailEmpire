// Le vie da non chiudere (CO-51, CO-52) e lo spazio davanti agli arredi (CO-47), sulla pianta come sarebbe dopo. Si parte dagli ingressi
// e dallo scarico, e ci si allarga su tutte le caselle a cui si arriva: da capo, per ogni casella che la sagoma attraversa.
import { getFurniture } from '../../catalog'
import { cellNumber } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { canUse, cellsAround, cellsByDock, cellsToUse, closedSide, type ClosedSide } from '../plan/access'
import { FACINGS, NOWHERE, cellBeside } from '../plan/cells'
import { isCheckout } from '../plan/kinds'
import { named } from '../plan/names'
import { canStand, noWall, roomUse, type Placed, type Plan, type Walkers } from '../plan/plan'
import { LAST_ROW } from '../plan/street'

/** La pianta come sarebbe dopo, con ogni arredo già al suo posto: in `stand` contano anche le sagome, e ciò che si ha in mano (CO-49). */
export type Trial = Pick<Plan, 'structure' | 'furniture' | 'rooms' | 'doors' | 'stand' | 'passes'>
/** La pianta di adesso, vista così. */
export const trialOf = (plan: Plan): Trial => ({ ...plan, stand: plan.solid })

/** Gli arredi a cui manca la fila libera a un lato di accesso (CO-47), dal primo comprato, e a quale: se sono due si dice quello davanti. */
export const withoutSpace = (trial: Trial): readonly { readonly piece: Placed; readonly side: ClosedSide }[] => trial.furniture.flatMap((piece) => {
  const closed = [closedSide(trial, piece, 'customers'), closedSide(trial, piece, 'squad')]
  const side = SAID_FIRST.find((one) => closed.includes(one))
  return side ? [{ piece, side }] : []
})
const SAID_FIRST: readonly ClosedSide[] = ['front', 'back', 'around']

export interface ClosedWays {
  /** Gli arredi a cui qualcuno non arriva più, dal primo comprato. */
  readonly furniture: readonly Placed[]
  /** Dalla strada non si arriva più a tutti gli ingressi. */
  readonly entrance: boolean
  /** Dallo scarico non si arriva più a un retro. */
  readonly dock: boolean
}

/**
 * Le vie di CO-51 per chi va a piedi. Nella fase 1 si va e si torna per la stessa via: se da un ingresso si arriva a un arredo, da lì si
 * arriva anche all'ingresso, e alla cassa se ce n'è una, perché alla cassa si arriva dallo stesso ingresso.
 */
export function closedWays(trial: Trial): ClosedWays {
  const entrances = trial.doors.filter(({ entrance }) => entrance).map(({ cells }) => cells)
  const arrives = (reached: Uint8Array, cells: readonly number[]): boolean => cells.some((cell) => reached[cell] === 1)

  // i clienti fuori: dalla strada, e da accanto a ogni posto auto, a tutti gli ingressi
  const outside = reach(trial, entrances[0] ?? [], 'customers', 'outdoors')
  const entrance = !arrives(outside, LAST_ROW) || entrances.some((cells) => !arrives(outside, cells))
  // i clienti dentro: da ogni ingresso, senza uscire. Due ingressi della stessa sala arrivano alle stesse caselle
  const inside: Uint8Array[] = []
  for (const cells of entrances) if (!inside.some((known) => arrives(known, cells))) inside.push(reach(trial, cells, 'customers', 'indoors'))
  // la squadra: da ogni ingresso, dappertutto. La merce: da accanto ai colli, senza uscire e senza passare da un ingresso
  const squad = reach(trial, entrances[0] ?? [], 'squad', 'everywhere')
  const goods = reach(trial, cellsByDock(trial), 'carriers', 'indoors')

  const isCut = (piece: Placed): boolean => {
    const { data, keeps } = getFurniture(piece.model)
    // all'aperto conta ciò che si raggiunge fuori; ma se dalla strada non si entra più il guaio è quello, e il resto non si guarda
    const isOutside = roomUse(trial, cellNumber(piece.place)) === 'outside'
    return (isOutside ? (entrance ? [] : [outside]) : inside).some((reached) => !canUse(trial, piece, 'customers', reached))
      || (data.cars !== undefined && !entrance && !arrives(outside, cellsAround(trial, piece, 'customers')))
      || !canUse(trial, piece, 'squad', squad)
      || (keeps !== null && !canUse(trial, piece, 'carriers', goods))
      || (piece.state !== 'ready' && !arrives(squad, cellsAround(trial, piece, 'squad')))
  }
  return {
    furniture: trial.furniture.filter(isCut),
    entrance,
    // in un retro si entra solo da una porta: basta guardare quelle
    dock: !trial.doors.some(({ cells }) => cells.some((cell) => goods[cell] === 1 && roomUse(trial, cell) === 'back')),
  }
}

/** Le righe 9 e 10 di CO-54: lo spazio davanti a un arredo, questo o un altro, e poi le vie. */
export function closes(trial: Trial): Reason | null {
  const lacking = withoutSpace(trial)
  if (lacking.length > 0) return { code: 'place.noFront', furniture: named(lacking[0].piece), side: lacking[0].side, others: lacking.length - 1 }
  const { furniture, entrance, dock } = closedWays(trial)
  if (furniture.length > 0) return { code: 'place.closesWay', to: named(furniture[0]), others: furniture.length - 1 }
  return entrance ? { code: 'place.closesWay', to: 'entrance', others: 0 } : dock ? { code: 'place.closesWay', to: 'dock', others: 0 } : null
}
/**
 * La riga 10 bis: una cassa, `piece`, che avrebbe davanti la stessa casella di un'altra. Le due file comincerebbero da lì, e una casella è
 * di una fila sola (CL-91). Contano anche quelle che devono ancora arrivare.
 */
export function linesMeet(trial: Trial, piece: Placed): Reason | null {
  if (!isCheckout(piece.model)) return null
  const paysAt = (one: Placed): number | undefined => cellsToUse(trial, one, 'customers').at(0), here = paysAt(piece)
  const other = trial.furniture.find((one) => one !== piece && isCheckout(one.model) && paysAt(one) === here)
  return other ? { code: 'place.linesMeet', furniture: named(other) } : null
}
/** La riga 7: davanti e dietro ogni porta ci si deve poter stare (CO-48). */
export const doorBlocked = (trial: Trial): Reason | null =>
  (trial.doors.some(({ cells }) => cells.some((cell) => !canStand(trial, cell, 'squad'))) ? { code: 'place.doorBlocked' } : null)

/** Le caselle a cui si arriva da queste, in quattro direzioni (CO-52), restando fuori dalle stanze, dentro, o senza limiti. */
function reach(trial: Trial, from: readonly number[], walkers: Walkers, where: 'outdoors' | 'indoors' | 'everywhere'): Uint8Array {
  const reached = new Uint8Array(trial.rooms.length), road: number[] = []
  const enter = (cell: number): void => {
    if (cell === NOWHERE || reached[cell] === 1 || !canStand(trial, cell, walkers)) return
    if (where !== 'everywhere' && (trial.rooms[cell] > 0) !== (where === 'indoors')) return
    reached[cell] = 1
    road.push(cell)
  }
  from.forEach(enter)
  // l'elenco si allunga mentre lo si scorre
  for (const cell of road) for (const side of FACINGS) if (noWall(trial, cell, side, walkers)) enter(cellBeside(cell, side))
  return reached
}
