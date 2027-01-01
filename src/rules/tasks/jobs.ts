// I lavori di formati.md, 2.
import type { OwnerWork } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
import { serve } from '../checkout/serve'
import type { PersonState, State, Stay, TaskState } from '../state'
import { build } from './build'
import type { Carrying, Job, Next } from './job'
import { crateNow } from './list'
import { putBack } from './put-back'
import { restock, restockProduct } from './restock'
import { store } from './store'
import { takeBack } from './take-back'
import { nextOnTrip } from './trips'

/** Non è una tabella: i lavori muovono la merce, la merce chiama gli incarichi, e una tabella nascerebbe prima di loro. */
function getJob({ kind }: OwnerWork): Job {
  switch (kind) {
    case 'build': return build
    case 'restock': return restock
    case 'restockProduct': return restockProduct
    case 'takeBack': return takeBack
    case 'putBack': return putBack
    case 'store': return store
    case 'serve': return serve
  }
}

/** Perché quella persona non può cominciare quel lavoro; `null` se può. */
export const whyNotWork = (state: State, person: PersonState, work: OwnerWork): Reason | null => getJob(work).check(state, person, work)
/** I ripiani di un incarico che nasce adesso. */
export const toFillFor = (state: State, person: PersonState, work: OwnerWork): readonly Stay[] => getJob(work).toFill(state, person, work)
/** Che cosa sa di suo un lavoro che porta merce; `null` se non ne porta. */
export const carryingFor = (work: OwnerWork): Carrying | null => getJob(work).carrying
/**
 * Che cosa gli tocca adesso. Chi porta merce segue i suoi colli, anche quello già preso per il lavoro dopo; il suo lavoro però è finito quando di
 * suo non resta niente da portare (ME-54, ME-58).
 */
export function nextFor(state: State, person: PersonState, { work, trips, toFill }: TaskState): Next {
  const { carrying, next } = getJob(work)
  if (!carrying) return next(state, person, work)
  const crate = crateNow(state, person)
  return crate && (trips.length > 0 || carrying.plan(state, person, work, toFill ?? [], null)) ? nextOnTrip(state, person, crate.trip) : null
}
export const ownWork = (work: OwnerWork): OwnerWork => getJob(work).own(work)
