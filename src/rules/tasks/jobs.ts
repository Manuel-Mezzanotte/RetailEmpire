// I lavori costruiti: gli altri di formati.md, 2 arrivano uno alla volta.
import type { OwnerWork } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
import type { PersonState, State, Stay, TaskState, Trip } from '../state'
import { build } from './build'
import type { Job, Next } from './job'
import { putBack } from './put-back'
import { restock, restockProduct } from './restock'
import { store } from './store'
import { takeBack } from './take-back'

/** `null` se non c'è. Non è una tabella: i lavori muovono la merce, la merce chiama gli incarichi, e una tabella nascerebbe prima di loro. */
function findJob({ kind }: OwnerWork): Job | null {
  switch (kind) {
    case 'build': return build
    case 'restock': return restock
    case 'restockProduct': return restockProduct
    case 'takeBack': return takeBack
    case 'putBack': return putBack
    case 'store': return store
    default: return null
  }
}
/** Quello di un incarico già dato: se non c'è è un difetto del programma. */
function getJob(work: OwnerWork): Job {
  const its = findJob(work)
  if (!its) throw new Error(`incarichi: «${work.kind}» non c'è`)
  return its
}

/** Perché quella persona non può cominciare quel lavoro; `null` se può. */
export function whyNotWork(state: State, person: PersonState, work: OwnerWork): Reason | null {
  const its = findJob(work)
  return its ? its.check(state, person, work) : { code: 'impossible' }
}
/** I ripiani di un incarico che nasce adesso. */
export const toFillFor = (state: State, person: PersonState, work: OwnerWork): readonly Stay[] => getJob(work).toFill(state, person, work)
/** Il viaggio che un incarico chiede adesso: lo stesso di prima, finché va bene. */
export const tripFor = (state: State, person: PersonState, { work, trip, toFill }: TaskState): Trip | null => getJob(work).trip(state, person, work, trip, toFill)
export const nextFor = (state: State, person: PersonState, { work, trip }: TaskState): Next => getJob(work).next(state, person, work, trip)
export const ownWork = (work: OwnerWork): OwnerWork => getJob(work).own(work)
