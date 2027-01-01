// Ciò che sta accanto allo stato, e non dentro: ciò che si ricava, ciò che serve solo alla vista, e la pausa (docs/tecnica/regole.md, 1
// e 3). Non si salva e non conta nell'impronta. Nasce da solo la prima volta che serve, anche per una partita appena riaperta.
import type { Id, Time } from '../shared/basics'
import type { Wish } from './customers/wishes'
import type { Skip } from './hours/skip'
import type { Icon } from './notices/icons'
import type { State } from './state'
import type { Plan } from './plan/plan'
import type { WakeQueue } from './time/wakes'
import type { News } from './view/news'
import { Slots } from './view/slots'

export interface Beside {
  /** La pausa del giocatore. Non si salva: una partita si apre sempre ferma (PA-48). */
  paused: boolean
  /** `null` finché non serve, e di nuovo dopo ogni cambiamento della pianta. */
  plan: Plan | null
  wakes: WakeQueue | null
  /** Si è liberato un posto in magazzino o allo scarico: ciò che aspetta sul camion ci riprova (goods/deliveries.ts). */
  roomFreed: boolean
  /** È successo qualcosa che si deve vedere subito negli avvisi e sulle icone: non si aspetta il minuto (notices/watch.ts). */
  watchNow: boolean
  /** Le icone sopra gli arredi che la vista conosce; `null` finché nessuno le ha chieste. */
  icons: ReadonlyMap<Id, Icon> | null
  /** Il salto in corso, o l'ultimo da quando si è aperta la partita (PA-83). */
  skip: Skip | null
  /** Quanti pacchi resteranno da montare a ogni ora a cui si può saltare (hours/preview.ts); `null` dopo ogni mossa, e quando apre o chiude. */
  toBuild: ReadonlyMap<Time, number> | null
  /** Chi uscirebbe di casa in un giorno, già in ordine (customers/arrivals.ts): gli ultimi due giorni chiesti. */
  readonly comers: { readonly day: number; readonly isNew: boolean; readonly wishes: readonly Wish[] }[]
  /** Le novità che aspettano `takeFrame`. */
  readonly news: News
  /** I posti di persone e arredi nei messaggi alla vista. */
  readonly people: Slots
  readonly furniture: Slots
}

const BESIDE = new WeakMap<State, Beside>()

export function beside(state: State): Beside {
  let side = BESIDE.get(state)
  if (!side) {
    side = { paused: true, plan: null, wakes: null, roomFreed: false, watchNow: false, icons: null, skip: null, toBuild: null, comers: [], news: { changes: [], tracts: [] }, people: new Slots(state.people), furniture: new Slots(state.furniture) }
    BESIDE.set(state, side)
  }
  return side
}
