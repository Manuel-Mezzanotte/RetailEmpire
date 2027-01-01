// Le sveglie (docs/tecnica/regole.md, 2). Niente si controlla di continuo: ogni cosa che deve succedere ha un istante e un numero, e si
// eseguono in ordine di istante; a pari istante, in ordine di numero.
import type { Time } from '../../shared/basics'
import { beside } from '../beside'
import type { Awake, DeliveryState, FurnitureState, PersonState, ShopState, State, TruckState, VisitsState } from '../state'

/** Che cosa si sveglia. Che cosa fa quando suona lo dice la tabella di advance.ts. */
export interface Rung {
  readonly midnight: Awake; readonly shop: ShopState; readonly furniture: FurnitureState; readonly person: PersonState; readonly delivery: DeliveryState
  readonly truck: TruckState; readonly visits: VisitsState
}
export type Bell = keyof Rung
export type Wake<B extends Bell = Bell> = { readonly [K in B]: { readonly at: Time; readonly order: number; readonly bell: K; readonly thing: Rung[K] } }[B]
const wakeFor = <B extends Bell>(bell: B, thing: Rung[B], at: Time): Wake => ({ at, order: thing.order, bell, thing }) as Wake

const before = (a: Wake, b: Wake): boolean => a.at < b.at || (a.at === b.at && a.order < b.order)

/** La coda: un mucchio, con la prima sveglia sempre in cima. Non si salva: si rifà da ciò che è scritto su chi le aspetta. */
export class WakeQueue {
  private readonly heap: Wake[] = []

  push(wake: Wake): void {
    const { heap } = this
    let at = heap.push(wake) - 1
    while (at > 0) {
      const parent = Math.floor((at - 1) / 2)
      if (before(heap[parent], wake)) break
      heap[at] = heap[parent]
      at = parent
    }
    heap[at] = wake
  }
  /** Toglie dalla coda la prima sveglia entro `until`; `null` se non ce n'è più. Quelle sostituite da un'altra si saltano. */
  next(until: Time): Wake | null {
    while (this.heap.length > 0 && this.heap[0].at <= until) {
      const wake = this.pop()
      if (holds(wake)) return wake
    }
    return null
  }
  /** Le sveglie che valgono ancora, in ordine: serve ai controlli. */
  pending(): readonly Wake[] { return this.heap.filter(holds).sort((a, b) => a.at - b.at || a.order - b.order) }

  private pop(): Wake {
    const { heap } = this
    const first = heap[0], last = heap.pop()
    if (last && heap.length > 0) {
      let at = 0
      for (;;) {
        let child = at * 2 + 1
        if (child >= heap.length) break
        if (child + 1 < heap.length && before(heap[child + 1], heap[child])) child++
        if (before(last, heap[child])) break
        heap[at] = heap[child]
        at = child
      }
      heap[at] = last
    }
    return first
  }
}

/** Vale ancora solo se sulla cosa è scritta proprio questa. */
const holds = ({ at, order, thing }: Wake): boolean => thing.wake === at && thing.order === order

/** Mette una sveglia. Se ce n'era già un'altra, quella non vale più. */
export function setWake<B extends Bell>(state: State, bell: B, thing: Rung[B], at: Time): void {
  if (at < state.now) throw new Error(`sveglie: ${at} è già passato, adesso è ${state.now}`)
  thing.wake = at
  thing.order = state.nextOrder++
  beside(state).wakes?.push(wakeFor(bell, thing, at))
}

/** La coda di adesso. Dopo una riapertura si rifà da ciò che è scritto su ogni cosa. */
export const wakesOf = (state: State): WakeQueue => (beside(state).wakes ??= gather(state))
export function gather(state: State): WakeQueue {
  const queue = new WakeQueue()
  const add = <B extends Bell>(bell: B, thing: Rung[B]): void => { if (thing.wake !== null) queue.push(wakeFor(bell, thing, thing.wake)) }
  add('midnight', state.midnight)
  add('shop', state.shop)
  add('visits', state.visits)
  for (const furniture of state.furniture) add('furniture', furniture)
  for (const person of state.people) add('person', person)
  for (const delivery of state.deliveries) add('delivery', delivery)
  add('truck', state.truck)
  return queue
}
