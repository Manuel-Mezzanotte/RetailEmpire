// I gesti di chi lavora (docs/tecnica/regole.md, 10): cominciarne uno, lasciarlo a metà, finirlo.
import { closeReceipt } from '../checkout/serve'
import { finishBuilding, keepBuilt } from '../plan/building'
import { findById, getById, type PersonState, type State, type TaskState } from '../state'
import { setWake } from '../time/wakes'
import { show } from '../view/news'
import type { Doing } from './job'
import { handOver } from './trips'

/** Comincia adesso; quando suona la sveglia è finito. Di uno scontrino se ne accorge anche il cliente, che poi paga. */
export function begin(state: State, person: PersonState, { gesture, facing, lasts }: Doing): void {
  person.gesture = gesture
  person.facing = facing
  setWake(state, 'person', person, state.now + lasts)
  show(state, person)
  if (gesture.kind === 'scan') setWake(state, 'person', getById(state.people, gesture.customer, 'il cliente'), state.now)
}

/**
 * Lo lascia a metà, e da adesso è fermo. Di un montaggio resta il lavoro fatto (CO-62), se il pacco c'è ancora; la merce non si è mossa
 * (ME-04). Uno scontrino no: cominciato, si finisce sempre (PA-33).
 */
export function leaveGesture(state: State, person: PersonState): void {
  const { gesture } = person
  if (!gesture || gesture.kind === 'scan') return
  const furniture = gesture.kind === 'build' ? findById(state.furniture, gesture.furniture) : undefined
  if (furniture) keepBuilt(state, furniture, state.now - person.since)
  person.gesture = null
  person.since = state.now
  person.wake = null
  show(state, person, true)
}

/** È arrivato in fondo, se ne stava facendo uno. Finito uno scontrino, chi serviva può avere già un altro incarico, o nessuno. */
export function finishGesture(state: State, person: PersonState, task: TaskState | undefined): void {
  const { gesture } = person
  if (!gesture) return
  if (gesture.kind === 'scan') { closeReceipt(state, person, gesture); return }
  person.gesture = null
  if (gesture.kind === 'build') finishBuilding(state, getById(state.furniture, gesture.furniture, 'il pacco'))
  else if (task && (gesture.kind === 'take' || gesture.kind === 'put')) handOver(state, person, task, gesture)
  else throw new Error(`incarichi: ${person.id} ha finito «${gesture.kind}», che non è un lavoro`)
}
