// Il salto alla prossima apertura (PA-76…85). Il tempo lo porta avanti chi fa andare le regole, con lo stesso `advance` di sempre
// (docs/tecnica/regole.md, 11): qui c'è quando si può, dove si arriva, e che cosa si legge prima e dopo.
import { SKIPS, WALK_CELL, minutes } from '../../catalog'
import type { Id, Named, Time } from '../../shared/basics'
import type { Command } from '../../shared/commands'
import type { Crates } from '../../shared/pages/orders'
import type { SkipChoice } from '../../shared/pages/opening'
import type { Reason } from '../../shared/reasons'
import { beside } from '../beside'
import { cratesFor, cratesOf } from '../goods/count'
import { ownerOf } from '../people/owner'
import { toBuild } from '../plan/building'
import { named } from '../plan/names'
import { findById, type FurnitureState, type Stack, type State } from '../state'
import { taskOf } from '../tasks/tasks'
import { roadLeft } from '../walk/walk'
import { peopleInside } from './opening'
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

/** Le quattro ore di PA-78, e che cosa succede fino a ognuna (PA-82). */
export function skipsOf(state: State): readonly SkipChoice[] {
  return whyNotSkip(state) ? [] : SKIPS.flatMap((before): readonly SkipChoice[] => {
    const at = landingOf(state, before)
    if (at === null) return []
    if (at <= state.now) return [{ before, at, passed: true, crates: 0, parcels: 0, toBuild: 0 }]
    const { goods, parcels } = comingBy(state, at)
    return [{ before, at, passed: false, crates: cratesOf(goods), parcels: parcels.length, toBuild: parcels.length + leftToBuildBy(state, at) }]
  })
}
/** Ciò che arriva entro quell'ora, compresa: la merce, un prodotto per riga, e gli arredi. Ciò che aspetta sul camion è già arrivato. */
function comingBy({ deliveries, furniture }: State, at: Time): { readonly goods: readonly Stack[]; readonly parcels: readonly FurnitureState[] } {
  const isDue = ({ wake }: { readonly wake: Time | null }): boolean => wake !== null && wake <= at, goods: Stack[] = []
  for (const { product, units } of deliveries.filter(isDue).flatMap((delivery) => delivery.goods)) {
    const same = goods.find((stack) => stack.product === product)
    if (same) same.units += units
    else goods.push({ product, units })
  }
  return { goods, parcels: furniture.filter((piece) => piece.state === 'ghost' && isDue(piece)) }
}
/** I pacchi già qui che a quell'ora sono ancora da montare: tutti, meno quello del proprietario se fa in tempo a finirlo (PA-81). */
function leftToBuildBy(state: State, at: Time): number {
  const owner = ownerOf(state), task = taskOf(state, owner), waiting = state.furniture.filter((piece) => piece.state === 'parcel').length
  const piece = task?.work.kind === 'build' ? findById(state.furniture, task.work.furniture) : undefined
  if (!piece || owner.wake === null) return waiting
  const left = owner.gesture?.kind === 'build' ? 0 : roadLeft(state, owner).length * WALK_CELL + toBuild(piece)
  return owner.wake + left <= at ? waiting - 1 : waiting
}

/** Se un salto è cominciato e non è ancora arrivato: fino a che ora; `null` se no. Intanto non si accettano mosse. */
export function skippingTo(state: State): Time | null {
  const { skip } = beside(state)
  return skip && skip.built === null ? skip.to : null
}
/** Comincia. Lo stato non cambia: chi aspettasse quelle ore senza toccare niente avrebbe la stessa partita (PA-80). */
export function startSkip(state: State, to: Time): void {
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
