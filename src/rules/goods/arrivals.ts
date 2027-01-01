// Che cosa arriva, e quando: ciò che si ordina (ME-26, ME-27) e ciò che è già in viaggio.
import { ARRIVAL_TIMES, MINUTE, getGoods } from '../../catalog'
import type { CatalogId, Time } from '../../shared/basics'
import type { OrderLine } from '../../shared/commands'
import type { DeliveryState, State } from '../state'
import type { Load } from './stow'

/** Ciò che arriva insieme, un prodotto dopo l'altro come nel carrello (ME-36). */
export interface Shipment { readonly arrives: Time; readonly loads: readonly Load[] }

const TIMES = new Map(ARRIVAL_TIMES.flatMap(({ time, departments }) => departments.map((department) => [department, time] as const)))

/**
 * Quando arriva un prodotto ordinato adesso. A minuti interi: l'ora che si legge è quella vera (ME-34), e due ordini con la stessa ora
 * arrivano nello stesso istante (ME-36).
 */
function arrivalOf(now: Time, product: CatalogId): Time {
  const { department } = getGoods(product), time = TIMES.get(department)
  if (time === undefined) throw new Error(`merce: quanto ci mette ad arrivare ciò che è di ${department}?`)
  return Math.floor((now + time) / MINUTE) * MINUTE
}

/** Un ordine fatto adesso, diviso nelle sue consegne: dalla prima che arriva. */
export function shipmentsOf(now: Time, lines: readonly OrderLine[]): readonly Shipment[] {
  const shipments: { readonly arrives: Time; readonly loads: Load[] }[] = []
  for (const { product, crates } of lines) {
    const arrives = arrivalOf(now, product), load: Load = { product, units: crates * getGoods(product).crate, from: { at: 'supplier' } }
    const together = shipments.find((shipment) => shipment.arrives === arrives)
    if (together) together.loads.push(load)
    else shipments.push({ arrives, loads: [load] })
  }
  return shipments.sort((a, b) => a.arrives - b.arrives)
}

/** Ciò che una consegna deve ancora scaricare. */
export const loadsOf = ({ id, goods }: DeliveryState): readonly Load[] => goods.map((stack) => ({ ...stack, from: { at: 'inTransit', delivery: id } }))

/** Le consegne, dalla prima che arriva; nello stesso istante, dall'ordine più vecchio (ME-36). Quelle ferme sul camion sono già arrivate. */
export const inOrder = ({ deliveries }: State): readonly DeliveryState[] => deliveries.toSorted((a, b) => a.arrives - b.arrives || a.id - b.id)
/** La prima che porta quel prodotto. */
export const nextWith = (state: State, product: CatalogId): DeliveryState | undefined => inOrder(state).find(({ goods }) => goods.some((stack) => stack.product === product))
