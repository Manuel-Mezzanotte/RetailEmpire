// Le novità per la vista (docs/tecnica/formati.md, 4): si raccolgono mentre succedono, e `takeFrame` le consegna tutte insieme.
import { MINUTE } from '../../catalog'
import type { Time } from '../../shared/basics'
import { SEGMENT_BYTES, writeSegment, type Change, type Frame, type Segment } from '../../shared/frame'
import { beside } from '../beside'
import type { PersonState, State } from '../state'
import { holdingOf } from './looks'
import { tractOf, truckTracts } from './tracts'

/** Un tratto con i suoi istanti veri. Diventano secondi dall'ora in testa al messaggio solo quando il messaggio parte. */
export interface Tract extends Omit<Segment, 'start' | 'end'> { readonly start: Time; readonly end: Time }
export interface News { changes: Change[]; tracts: Tract[] }

/** Un cambiamento da mostrare. */
export function tell(state: State, change: Change): void { beside(state).news.changes.push(change) }
/** Che cosa ha con sé una persona da adesso. */
export const tellHands = (state: State, person: PersonState): void => tell(state, { is: 'hands', at: state.now, who: beside(state).people.of(person.id), holds: holdingOf(state, person) })
/** Che cosa fa una persona da adesso; con `atOnce`, senza finire ciò che faceva. */
export function show(state: State, person: PersonState, atOnce = false): void { beside(state).news.tracts.push(tractOf(state, person, atOnce)) }
/** Che cosa fa il camion da adesso. */
export function showTruck(state: State): void { beside(state).news.tracts.push(...truckTracts(state)) }

/** Scrive i tratti in un blocco: in quello dato, se ci stanno, altrimenti in uno nuovo. */
export function writeTracts(tracts: readonly Tract[], now: Time, spare?: ArrayBuffer): ArrayBuffer {
  const bytes = tracts.length * SEGMENT_BYTES
  const block = spare && spare.byteLength >= bytes ? spare : new ArrayBuffer(bytes)
  const view = new DataView(block)
  // un minuto di gioco è un secondo vero
  tracts.forEach((tract, index) => writeSegment(view, index, { ...tract, start: (tract.start - now) / MINUTE, end: (tract.end - now) / MINUTE }))
  return block
}

/** Le novità da quando è partito l'ultimo messaggio, e le azzera. `spare`: un blocco già letto dalla vista, da riempire di nuovo. */
export function takeFrame(state: State, spare?: ArrayBuffer): Omit<Frame, 'step' | 'pace'> {
  const { news, paused, people, furniture } = beside(state)
  const { changes, tracts } = news
  news.changes = []
  news.tracts = []
  people.sent()
  furniture.sent()
  return { now: state.now, paused, segments: writeTracts(tracts, state.now, spare), count: tracts.length, changes }
}
