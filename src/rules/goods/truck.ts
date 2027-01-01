// Il camion delle consegne (ME-34, ME-35; docs/tecnica/negozio-3d.md, 4.5): parte in tempo, resta allo scarico finché ha qualcosa a bordo,
// e se ne va. È sempre uno solo. Non decide niente: la merce arriva con la sua sveglia, qualunque cosa faccia lui.
import { TRUCK_STAY, TRUCK_WAY, getGoods, type Drive } from '../../catalog'
import type { Time } from '../../shared/basics'
import { TRUCK, type DockCrate } from '../../shared/frame'
import type { DeliveryState, Stack, State, TruckState } from '../state'
import { setWake } from '../time/wakes'
import { showTruck, tell } from '../view/news'
import { inOrder } from './arrivals'
import { cratesFor, cratesOf } from './count'

const lasting = (way: readonly Drive[]): Time => way.reduce((sum, { lasts }) => sum + lasts, 0)
export const COMES = lasting(TRUCK_WAY.comes), GOES = lasting(TRUCK_WAY.goes)

/** Una consegna arrivata, ma che non è ancora scesa tutta. */
export const isAboard = ({ wake }: DeliveryState): boolean => wake === null
/** Quando arriva la prossima; `null` se non se ne aspettano. */
export const nextArrival = ({ deliveries }: State): Time | null =>
  deliveries.reduce<Time | null>((first, { wake }) => (wake === null || (first !== null && first <= wake) ? first : wake), null)

function turnTo(state: State, doing: TruckState['doing']): void {
  state.truck.doing = doing
  state.truck.since = state.now
  showTruck(state)
}

/** Se è via, si prepara a partire per la prossima consegna. Si chiede quando ne nasce una, e quando è tornato. */
export function awaitNext(state: State): void {
  const { truck } = state, next = nextArrival(state)
  if (truck.doing === 'away' && next !== null) setWake(state, 'truck', truck, next - COMES)
}

/** Porta una consegna: è già allo scarico, o ci arriva in questo istante. */
export function bring(state: State, goods: readonly Stack[]): void {
  const { truck } = state, isOnTheRoad = truck.doing === 'coming'
  if (truck.doing !== 'here') turnTo(state, 'here')
  pile(truck.brought, goods)
  // chi l'ha visto partire sa già che cosa ha a bordo
  if (!isOnTheRoad) showCargo(state)
}
/** Aggiunge dei pezzi a un elenco che ha un prodotto per riga. */
function pile(onto: Stack[], goods: readonly Stack[]): void {
  for (const { product, units } of goods) {
    const same = onto.find((stack) => stack.product === product)
    if (same) same.units += units
    else onto.push({ product, units })
  }
}

/** Che cosa consegna, un prodotto per riga: ciò che aspettano allo scarico, finché è per strada; poi ciò che ha portato. `null` se è via. */
export function cargoOf({ truck: { doing, since, brought }, deliveries }: State): readonly Stack[] | null {
  if (doing === 'away') return null
  if (doing !== 'coming') return brought
  const goods: Stack[] = []
  for (const delivery of deliveries) if (delivery.arrives === since + COMES) pile(goods, delivery.goods)
  return goods
}
/** I colli a bordo adesso, nell'ordine in cui scendono (ME-36); di un prodotto, per primo quello già cominciato. */
export function aboard(state: State): readonly DockCrate[] {
  const { now, truck: { doing, since } } = state, here = doing === 'coming' ? since + COMES : now
  return inOrder(state).filter(({ arrives }) => arrives <= here).flatMap(({ goods }) => goods.flatMap(({ product, units }) => {
    const { crate } = getGoods(product), crates = cratesFor(product, units)
    return Array.from({ length: crates }, (_, index): DockCrate => ({ product, units: index === 0 ? units - (crates - 1) * crate : crate }))
  }))
}
/** Lo dice alla vista: quando il camion parte per venire qui, e ogni volta che a bordo cambia qualcosa. */
export function showCargo(state: State): void { tell(state, { is: 'cargo', at: state.now, crates: aboard(state) }) }
/** Quanti colli sono rimasti a bordo, perché non c'è posto (ME-35). */
export const cratesAboard = ({ deliveries }: State): number => deliveries.filter(isAboard).reduce((sum, { goods }) => sum + cratesOf(goods), 0)
/** Dopo aver scaricato: se è vuoto resta ancora un momento, altrimenti aspetta che si liberi un posto. */
export function rest(state: State): void {
  const { truck } = state
  if (state.deliveries.some(isAboard)) truck.wake = null
  else setWake(state, 'truck', truck, state.now + TRUCK_STAY)
}

/** La sua sveglia: parte da lontano, se ne va dallo scarico, o è uscito dalla strada. */
export function driveOn(state: State, truck: TruckState): void {
  const next = nextArrival(state)
  switch (truck.doing) {
    case 'away':
      turnTo(state, 'coming')
      return showCargo(state)
    case 'here':
      // se la prossima è così vicina che non farebbe in tempo a tornare, l'aspetta qui
      if (next !== null && next <= state.now + GOES + COMES) return
      turnTo(state, 'leaving')
      return setWake(state, 'truck', truck, state.now + GOES)
    case 'leaving':
      truck.brought.length = 0
      truck.doing = 'away'
      truck.since = state.now
      tell(state, { is: 'leave', at: state.now, who: TRUCK })
      return awaitNext(state)
    case 'coming': throw new Error('camion: mentre arriva non ha una sveglia, lo ferma la consegna')
  }
}
