// Il salto alla prossima apertura (PA-76…85). Il tempo lo porta avanti chi fa andare le regole, con lo stesso `advance` di sempre
// (docs/tecnica/regole.md, 11): qui c'è quando si può, dove si arriva, e che cosa si legge dopo. Prima di saltare: preview.ts.
import { minutes } from '../../catalog'
import type { Id, Named, Time } from '../../shared/basics'
import type { Command } from '../../shared/commands'
import type { Crates } from '../../shared/pages/orders'
import type { Reason } from '../../shared/reasons'
import { beside } from '../beside'
import { cratesFor } from '../goods/count'
import { named } from '../plan/names'
import type { FurnitureState, Stack, State } from '../state'
import { peopleInside, stopWaiting } from './opening'
import { nextStart } from './week'

export type Before = Extract<Command, { readonly do: 'time.skip' }>['before']
/** Un salto: quello in corso, o l'ultimo fatto da quando si è aperta la partita. */
export interface Skip {
  readonly from: Time
  readonly to: Time
  /** Ciò che arriva nel frattempo: si sa già alla partenza, perché durante il salto non si ordina niente. */
  readonly goods: readonly Crates[]
  readonly parcels: readonly Named[]
  /** Gli arredi che alla partenza non erano ancora montati. */
  readonly toBuild: readonly Id[]
  /** Quelli montati nel frattempo; `null` finché non si è arrivati. */
  built: readonly Named[] | null
}

/** Perché non si può saltare (PA-85); `null` se si può. */
export function whyNotSkip(state: State): Reason | null {
  const { now, shop: { state: stage, week } } = state
  if (stage === 'open') return { code: 'skip.open' }
  if (stage === 'closing') return { code: 'skip.closing', customers: peopleInside(state).length }
  if (nextStart(week, now) !== null) return null
  return { code: week.every((day) => day.length === 0) ? 'skip.noOpening' : 'skip.always' }
}
/** A che ora si arriva, tanti minuti prima della prossima apertura (PA-77, PA-78); `null` se non ce n'è una. */
export function landingOf({ now, shop: { week } }: State, before: Before): Time | null {
  const opens = nextStart(week, now)
  return opens === null ? null : opens - minutes(before)
}

/** Ciò che arriva entro quell'ora, compresa: la merce, un prodotto per riga, e gli arredi. Ha una sveglia solo ciò che è in viaggio: ciò che aspetta sul camion è già arrivato. */
export function comingBy({ deliveries, furniture }: State, at: Time): { readonly goods: readonly Stack[]; readonly parcels: readonly FurnitureState[] } {
  const isDue = ({ wake }: { readonly wake: Time | null }): boolean => wake !== null && wake <= at, goods: Stack[] = []
  for (const { product, units } of deliveries.filter(isDue).flatMap((delivery) => delivery.goods)) {
    const same = goods.find((stack) => stack.product === product)
    if (same) same.units += units
    else goods.push({ product, units })
  }
  return { goods, parcels: furniture.filter(isDue) }
}

/** Se un salto è cominciato e non è ancora arrivato: fino a che ora; `null` se no. Intanto non si accettano mosse. */
export function skippingTo(state: State): Time | null {
  const { skip } = beside(state)
  return skip && skip.built === null ? skip.to : null
}
/** Comincia. Lo stato cambia solo se il negozio aspettava di aprire (PA-76): chi aspettasse quelle ore senza toccare niente avrebbe la stessa partita (PA-80). */
export function startSkip(state: State, to: Time): void {
  stopWaiting(state)
  const { goods, parcels } = comingBy(state, to)
  beside(state).skip = {
    from: state.now, to, goods: goods.map(({ product, units }) => ({ product, units, crates: cratesFor(product, units) })), parcels: parcels.map(named),
    toBuild: state.furniture.filter((piece) => piece.state !== 'ready').map(({ id }) => id), built: null,
  }
}
/** Si guarda a ogni minuto: se il salto è arrivato, si scrive che cosa è stato montato (PA-83). */
export function landSkip(state: State): void {
  const { skip } = beside(state)
  if (skip && skip.built === null && state.now >= skip.to) skip.built = state.furniture.filter((piece) => piece.state === 'ready' && skip.toBuild.includes(piece.id)).map(named)
}
