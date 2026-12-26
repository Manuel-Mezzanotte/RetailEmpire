// Com'è fatto un lavoro (docs/tecnica/regole.md, 10): un file per ognuno, come le mosse.
import type { Facing, Time } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
import type { Gesture, PersonState, State, Stay, Trip } from '../state'

export type WorkKind = OwnerWork['kind']
export type WorkOf<Kind extends WorkKind> = Extract<OwnerWork, { readonly kind: Kind }>

/** Un gesto da cominciare qui, da che parte girati, e quanto dura. */
export interface Doing { readonly gesture: Gesture; readonly facing: Facing; readonly lasts: Time }
/**
 * Che cosa fa adesso chi ha un incarico: va in una casella, comincia un gesto dov'è, o aspetta lì, girato da quella parte, finché qualcuno
 * non lo sveglia. `null`: ha finito, o non si può più fare.
 */
export type Next = { readonly go: number } | Doing | { readonly wait: Facing } | null
export const isGoing = (next: Exclude<Next, null>): next is { readonly go: number } => 'go' in next
export const isWaiting = (next: Exclude<Next, null>): next is { readonly wait: Facing } => 'wait' in next

export interface Job<Work = OwnerWork> {
  /** Perché non si può cominciare; `null` se si può. È la stessa funzione che spegne il suo pulsante (SC-10, SC-58). */
  check(state: State, person: PersonState, work: Work): Reason | null
  /** I ripiani che riempirà, dal primo: si decidono quando l'incarico nasce (ME-54). Nessuno, se non ne riempie. */
  toFill(state: State, person: PersonState, work: Work): readonly Stay[]
  /**
   * Il viaggio da fare adesso: `now`, quello in corso, se va ancora bene, altrimenti uno nuovo. `null` se non resta niente da portare, e
   * sempre per un lavoro in cui non si porta niente. `toFill`: i ripiani che gli restano. Guarda e basta.
   */
  trip(state: State, person: PersonState, work: Work, now: Trip | null, toFill: readonly Stay[]): Trip | null
  /** Che cosa farebbe dalla casella in cui sta, o in cui sta entrando. Guarda e basta: se la pianta cambia si chiede di nuovo. */
  next(state: State, person: PersonState, work: Work, trip: Trip | null): Next
  /** Un lavoro arriva da un comando: nella partita entra solo ciò che è suo. */
  own(work: Work): Work
}
export const job = <Kind extends WorkKind>(its: Job<WorkOf<Kind>>): Job<WorkOf<Kind>> => its
