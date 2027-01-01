// Com'è fatto un lavoro (docs/tecnica/regole.md, 10): un file per ognuno, come le mosse.
import type { Facing, Time } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
import type { Asking } from '../goods/reserved'
import type { Gesture, Part, PersonState, State, Stay, Trip } from '../state'
import type { Held } from './trips'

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

/** Che cosa sa di suo un lavoro che porta merce. Guarda e basta. */
export interface Carrying<Work = OwnerWork> {
  /**
   * Il prossimo collo da prendere; `null` se non ce n'è nessuno che abbia già il suo posto. `toFill`: i ripiani che gli restano. `asking` manca
   * quando conta tutto ciò che è già promesso, anche a lui: per il primo collo ha le mani vuote, e il secondo deve stare insieme al primo (ME-58).
   */
  plan(state: State, person: PersonState, work: Work, toFill: readonly Stay[], asking: Asking | null): Trip | null
  /** Dove può posare ciò che ha già in mano, e quanti pezzi al massimo; quelli che avanzano tornano da dove sono partiti. */
  places(state: State, person: PersonState, work: Work, held: Held, toFill: readonly Stay[]): readonly Part[]
}

export interface Job<Work = OwnerWork> {
  /** Perché non si può cominciare; `null` se si può. È la stessa funzione che spegne il suo pulsante (SC-10, SC-58). */
  check(state: State, person: PersonState, work: Work): Reason | null
  /** I ripiani che riempirà, dal primo: si decidono quando l'incarico nasce (ME-54). Nessuno, se non ne riempie. */
  toFill(state: State, person: PersonState, work: Work): readonly Stay[]
  /** `null` per un lavoro in cui non si porta niente. */
  readonly carrying: Carrying<Work> | null
  /** Che cosa farebbe dalla casella in cui sta, o in cui sta entrando. Di chi porta merce lo dice il suo carico (loads.ts). Guarda e basta. */
  next(state: State, person: PersonState, work: Work): Next
  /** Un lavoro arriva da un comando: nella partita entra solo ciò che è suo. */
  own(work: Work): Work
}
export const job = <Kind extends WorkKind>(its: Job<WorkOf<Kind>>): Job<WorkOf<Kind>> => its
