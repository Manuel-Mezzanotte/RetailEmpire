// Che cosa sta facendo una persona, detto alla vista (docs/tecnica/formati.md, 4). Si ricava sempre da ciò che è scritto su di lei:
// così lo stesso tratto parte in un messaggio, o in uno stato completo chiesto a metà.
import { TRUCK_STOP, TRUCK_WAY } from '../../catalog'
import { cellCenter, cellFrom } from '../../shared/basics'
import { ACTION, NONE, NO_SHELF, TRUCK, type Segment } from '../../shared/frame'
import { beside } from '../beside'
import { waitsAt } from '../checkout/line'
import { isBrowsing } from '../customers/browse'
import { hasCart } from '../customers/carries'
import { isLending } from '../customers/lend'
import { isShopping, type Shopping } from '../customers/shopping'
import { basketOf } from '../customers/visit'
import { sumOf } from '../goods/parts'
import { SIDES } from '../plan/cells'
import { planOf } from '../plan/plan'
import { getById, type Gesture, type PersonState, type State } from '../state'
import { taskOf } from '../tasks/list'
import type { Tract } from './news'

/** `atOnce`: «subito», per chi viene spostato da una posa (CO-124). Conta solo appena succede: in uno stato completo non si sa e non serve. */
export function tractOf(state: State, person: PersonState, atOnce = false): Tract {
  const here = cellFrom(person.cell)
  const to = cellCenter(here)
  const common = { who: beside(state).people.of(person.id), atOnce, floor: here.floor, cart: cartOf(state, person), puts: false, furniture: NONE, shelf: NO_SHELF, units: 0 }
  if (person.from !== null && person.wake !== null) {
    const from = cellCenter(cellFrom(person.from))
    return { ...common, action: ACTION.walk, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start: person.since, end: person.wake }
  }
  // fermo: l'arrivo è il punto verso cui guarda
  const { gesture, wake, since } = person, ahead = SIDES[person.facing]
  const still = { ...common, fromX: to.x, fromZ: to.z, toX: to.x + ahead.col, toZ: to.z + ahead.row, start: since }
  if (gesture && wake !== null) return { ...still, ...deedOf(state, gesture), end: wake }
  const checkout = waitsAt(state, person)
  // quanto resta lì non si sa: finisce quando comincia il tratto dopo
  if (checkout !== null) return { ...still, action: ACTION.wait, furniture: beside(state).furniture.of(checkout), end: since }
  // chi serve, e aspetta un cliente, sta alla sua cassa
  const work = person.goal === null ? taskOf(state, person)?.work : undefined, furniture = work?.kind === 'serve' ? beside(state).furniture.of(work.station) : NONE
  return { ...still, action: ACTION.idle, furniture, end: since }
}
/**
 * Dove sta il suo carrello (regole.md, 9): davanti, nella direzione in cui camminava; se lì c'è un arredo o un muro lo segue, sulla casella
 * appena lasciata, e in fila lo segue sempre. Chi si volta verso un ripiano non lo gira. Le altre persone non contano (CL-78).
 */
function cartOf(state: State, person: PersonState): Segment['cart'] {
  if (!person.visit || !hasCart(person.visit)) return null
  const isFree = (planOf(state).exits.customers[person.cell] & (1 << (person.heading ?? person.facing))) !== 0
  return isFree && waitsAt(state, person) === null ? 'ahead' : 'behind'
}
/**
 * Un gesto: come si muove, su che cosa, quanti pezzi, e se li posa o li prende. Sistemare un ripiano in sala è `stock`; ogni altra volta che
 * la merce si prende o si posa è `crate`. Se in una fermata sola si lavora su più posti si dice il primo. Allo scarico l'arredo non c'è, e il
 * ripiano è il posto del collo.
 */
function deedOf(state: State, gesture: Gesture): Pick<Segment, 'action'> & Partial<Segment> {
  const slotOf = (id: number): number => beside(state).furniture.of(id)
  if (gesture.kind === 'build') return { action: ACTION.build, furniture: slotOf(gesture.furniture) }
  if (gesture.kind === 'scan') return { action: ACTION.scan, furniture: slotOf(gesture.checkout), units: sumOf(basketOf(getById(state.people, gesture.customer, 'il cliente'))) }
  if (gesture.kind === 'pay') return { action: ACTION.pay, furniture: slotOf(gesture.checkout) }
  if (isShopping(gesture)) return shoppingDeed(gesture, slotOf)
  // guarda e basta, come chi ne fa a meno
  if (isBrowsing(gesture)) return { action: ACTION.idle, furniture: slotOf(gesture.furniture), shelf: gesture.shelf }
  // un cestino, o un carrello: quando ce l'ha lo dicono le mani, alla fine (formati.md, 4)
  if (isLending(gesture)) return { action: ACTION.take, furniture: slotOf(gesture.furniture), puts: gesture.kind === 'giveBack' }
  const [{ place, units }] = gesture.parts, puts = gesture.kind === 'put'
  if (place.at === 'atDock') return { action: ACTION.crate, shelf: place.crate + 1, units, puts }
  return { action: puts && place.at === 'onShelf' ? ACTION.stock : ACTION.crate, furniture: slotOf(place.furniture), shelf: place.shelf, units, puts }
}

/** Un cliente prende, o si accorge che manca o che costa troppo. Chi ne fa a meno guarda e basta: non scuote la testa (CL-149). */
function shoppingDeed(gesture: Shopping, slotOf: (id: number) => number): Pick<Segment, 'action'> & Partial<Segment> {
  const { place } = gesture, there = place ? { furniture: slotOf(place.furniture), shelf: place.shelf } : {}
  if (gesture.kind === 'pick') return { action: ACTION.take, units: gesture.units, ...there }
  return { action: gesture.went === 'without' ? ACTION.idle : ACTION.miss, ...there }
}

/**
 * Che cosa fa il camion. In viaggio, i pezzi della sua via che gli restano: tutti insieme, così alla svolta non si ferma. Allo scarico è
 * fermo, girato a nord. Quando è via non ce n'è nessuno.
 */
export function truckTracts({ now, truck: { doing, since } }: State): readonly Tract[] {
  const common = { who: TRUCK, atOnce: false, floor: 0, cart: null, puts: false, furniture: NONE, shelf: NO_SHELF, units: 0 }
  if (doing === 'away') return []
  if (doing === 'here') {
    const { x, z } = TRUCK_STOP
    return [{ ...common, action: ACTION.idle, fromX: x, fromZ: z, toX: x, toZ: z - 1, start: since, end: since }]
  }
  let start = since
  return TRUCK_WAY[doing === 'coming' ? 'comes' : 'goes'].map(({ from, to, lasts }) => {
    const tract = { ...common, action: ACTION.drive, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start, end: start + lasts }
    start += lasts
    return tract
  }).filter(({ end }) => end > now)
}
