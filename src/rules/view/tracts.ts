// Che cosa sta facendo una persona, detto alla vista (docs/tecnica/formati.md, 4). Si ricava sempre da ciò che è scritto su di lei:
// così lo stesso tratto parte in un messaggio, o in uno stato completo chiesto a metà.
import { TRUCK_STOP, TRUCK_WAY } from '../../catalog'
import { cellCenter, cellFrom } from '../../shared/basics'
import { ACTION, NONE, NO_SHELF, TRUCK } from '../../shared/frame'
import { beside } from '../beside'
import { SIDES } from '../plan/cells'
import type { PersonState, State } from '../state'
import type { Tract } from './news'

/** `atOnce`: «subito», per chi viene spostato da una posa (CO-124). Conta solo appena succede: in uno stato completo non si sa e non serve. */
export function tractOf(state: State, person: PersonState, atOnce = false): Tract {
  const here = cellFrom(person.cell)
  const to = cellCenter(here)
  const common = { who: beside(state).people.of(person.id), atOnce, floor: here.floor, cart: null, furniture: NONE, shelf: NO_SHELF, units: 0 }
  if (person.from !== null && person.wake !== null) {
    const from = cellCenter(cellFrom(person.from))
    return { ...common, action: ACTION.walk, fromX: from.x, fromZ: from.z, toX: to.x, toZ: to.z, start: person.since, end: person.wake }
  }
  // fermo: l'arrivo è il punto verso cui guarda
  const { gesture, wake, since } = person, ahead = SIDES[person.facing]
  const still = { ...common, fromX: to.x, fromZ: to.z, toX: to.x + ahead.col, toZ: to.z + ahead.row, start: since }
  if (gesture && wake !== null) return { ...still, action: ACTION.build, furniture: beside(state).furniture.of(gesture.furniture), end: wake }
  // quanto resta lì non si sa: finisce quando comincia il tratto dopo
  return { ...still, action: ACTION.idle, end: since }
}

/**
 * Che cosa fa il camion. In viaggio, i pezzi della sua via che gli restano: tutti insieme, così alla svolta non si ferma. Allo scarico è
 * fermo, girato a nord. Quando è via non ce n'è nessuno.
 */
export function truckTracts({ now, truck: { doing, since } }: State): readonly Tract[] {
  const common = { who: TRUCK, atOnce: false, floor: 0, cart: null, furniture: NONE, shelf: NO_SHELF, units: 0 }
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
