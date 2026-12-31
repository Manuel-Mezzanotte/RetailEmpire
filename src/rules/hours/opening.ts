// Aprire e chiudere (PA-57…70, PA-75, PA-127). Il negozio ha una sveglia sola: il prossimo inizio o la prossima fine di una fascia.
import { PAPER_BAGS } from '../../catalog'
import type { Reason } from '../../shared/reasons'
import { beside } from '../beside'
import { closing, opened } from '../customers/arrivals'
import { checkoutsOf, hasBags, remedyFor } from '../notices/troubles'
import { planOf, roomUse } from '../plan/plan'
import type { PersonState, ShopState, State } from '../state'
import { endServing } from '../tasks/tasks'
import { setWake } from '../time/wakes'
import { tell } from '../view/news'
import { isWithin, nextEnd, nextStart, type Week } from './week'

export type WhyNotOpen = Extract<Reason, { readonly code: `open.${string}` }>
/** Perché non si può aprire, il primo motivo che vale; `null` se si può. Scaffali vuoti, o nessuno alla cassa, non c'entrano (PA-65). */
export function whyNotOpen(state: State): WhyNotOpen | null {
  if (hasBags(state)) return null
  const remedy = remedyFor(state)(PAPER_BAGS)
  // qualunque cassa riceva le buste, si apre (PA-127)
  if (checkoutsOf(state).length > 0) return { code: 'open.noBags', ...remedy }
  // le buste che ci sono già, o che arrivano, non mancano: allora manca solo la cassa (PA-64)
  return { code: remedy.then === 'order' ? 'open.nothing' : 'open.noCheckout' }
}

/** «Apri ora»: fino alla prossima fine di fascia (PA-62). La prima volta l'orario comincia a valere (PA-60). */
export function openNow(state: State): void {
  state.shop.started = true
  open(state, true)
}
/** «Chiudi ora»: fino al prossimo inizio di fascia (PA-62). */
export function closeNow(state: State): void { close(state, true) }
/** Chi salta mentre il negozio aspetta di aprire lo chiude fino al prossimo inizio di fascia, come con «Chiudi ora» (PA-76). Era già chiuso: non lo diventa adesso. */
export function stopWaiting(state: State): void {
  if (!state.shop.waiting) return
  state.shop.waiting = false
  state.shop.byHand = true
  awaitHours(state)
}

/** Il nuovo orario vale subito. Ciò che è stato aperto o chiuso a mano resta com'è, e a sorpresa non apre (PA-66). */
export function changeHours(state: State, week: Week): void {
  const { shop } = state
  shop.week = week.map((day) => day.map(({ from, to }) => ({ from, to })))
  const isOpenTime = isWithin(shop.week, state.now)
  if (shop.waiting) shop.waiting = isOpenTime
  if (shop.state === 'open' && !shop.byHand && !isOpenTime) close(state, false)
  else awaitHours(state)
}

/** Suona la sveglia del negozio: comincia una fascia, o ne finisce una (PA-61). */
export function turn(state: State, shop: ShopState): void {
  if (shop.state === 'open') return close(state, false)
  // apre `goOn`, subito dopo, se può. Se invece aspettava già, la fascia è finita senza che ci fosse una cassa: si riprova alla prossima
  shop.waiting = !shop.waiting
  shop.byHand = false
  awaitHours(state)
}

/**
 * Ciò che il negozio aspetta, e che non ha un'ora: una cassa pronta con le buste, se la fascia è già cominciata (PA-64, PA-127); che
 * l'ultimo cliente esca dalla porta, se sta chiudendo (PA-67). Si guarda dopo ogni sveglia e dopo ogni mossa.
 */
export function goOn(state: State): void {
  const { shop } = state
  if (shop.waiting && whyNotOpen(state) === null) open(state, false)
  else if (shop.state === 'closing' && !isSomeoneInside(state)) become(state, 'closed')
}

/** I clienti ancora fra le stanze. Si guardano le persone, non le visite (regole.md, 10). */
export function peopleInside(state: State): readonly PersonState[] {
  const plan = planOf(state)
  return state.people.filter(({ kind, cell }) => kind === 'customer' && roomUse(plan, cell) !== 'outside')
}
export const isSomeoneInside = (state: State): boolean => peopleInside(state).length > 0

/** Anche mentre chiude: chi stava andando alla cassa o all'uscita continua a farlo (PA-75). */
function open(state: State, byHand: boolean): void {
  const { shop } = state, closedSince = shop.since
  shop.waiting = false
  shop.byHand = byHand
  shop.since = state.now
  become(state, 'open')
  opened(state, closedSince)
  awaitHours(state)
}
function close(state: State, byHand: boolean): void {
  const { shop } = state
  shop.byHand = byHand
  shop.since = state.now
  become(state, isSomeoneInside(state) ? 'closing' : 'closed')
  closing(state)
  awaitHours(state)
}
function become(state: State, now: ShopState['state']): void {
  state.shop.state = now
  if (now === 'closed') endServing(state)
  tell(state, { is: 'shop', at: state.now, state: now })
  beside(state).watchNow = true
  beside(state).toBuild = null
}

/** Quando suonerà la prossima volta: aperto, o in attesa di una cassa, alla fine della fascia; se no al prossimo inizio. Prima del primo «Apri ora» mai. */
export function nextTurn({ now, shop: { week, started, state, waiting } }: State): number | null {
  if (!started) return null
  return state === 'open' || waiting ? nextEnd(week, now) : nextStart(week, now)
}
function awaitHours(state: State): void {
  const next = nextTurn(state)
  if (next === null) state.shop.wake = null
  else setWake(state, 'shop', state.shop, next)
}
