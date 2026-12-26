// Il tempo che passa (docs/tecnica/regole.md, 2): ogni cosa succede al suo istante esatto, anche fra un passo e l'altro. Quindi andare
// avanti di dodici ore in un colpo solo, o in 7.200 passi, dà la stessa partita.
import { MINUTE } from '../../catalog'
import type { Time } from '../../shared/basics'
import { beside } from '../beside'
import { customerWakes } from '../customers/visit'
import { deliver, unloadWaiting } from '../goods/deliveries'
import { driveOn } from '../goods/truck'
import { goOn, turn } from '../hours/opening'
import { watch } from '../notices/watch'
import { arrive } from '../plan/furniture'
import type { State } from '../state'
import { wakeUp } from '../tasks/tasks'
import { midnight } from './midnight'
import { wakesOf, type Bell, type Rung, type Wake } from './wakes'

/** Che cosa succede quando suona una sveglia. */
const RING: { readonly [B in Bell]: (state: State, thing: Rung[B]) => void } = {
  midnight, shop: turn, furniture: arrive, delivery: deliver, truck: driveOn,
  // un cliente segue la sua visita, chi lavora il suo incarico
  person: (state, person) => (person.visit ? customerWakes : wakeUp)(state, person),
}
function ring<B extends Bell>(state: State, { bell, thing }: Wake<B>): void { RING[bell](state, thing) }

/**
 * Porta avanti la partita fino a `until` compreso. A ogni minuto, quando tutto ciò che doveva succedere è successo, si guarda che cosa non
 * va (regole.md, 10). Se `until` è adesso non fa niente: le sveglie messe da un comando suonano al passo dopo. *Perché:* due ordini dati in
 * pausa arrivano tutti e due prima di ogni sveglia, e rifacendo le stesse mosse deve succedere lo stesso.
 */
export function advance(state: State, until: Time): void {
  if (!Number.isSafeInteger(until) || until < state.now) throw new Error(`tempo: da ${state.now} non si va a ${until}`)
  while (state.now < until) {
    const minute = state.now - (state.now % MINUTE) + MINUTE
    ringUntil(state, Math.min(minute, until))
    if (state.now === minute) watch(state)
  }
}
/** Fa suonare tutte le sveglie fino a `until` compreso. */
function ringUntil(state: State, until: Time): void {
  const wakes = wakesOf(state), side = beside(state)
  for (let wake = wakes.next(until); wake; wake = wakes.next(until)) {
    state.now = wake.at
    wake.thing.wake = null            // ha suonato: chi ne vuole un'altra se la mette
    ring(state, wake)
    if (side.roomFreed) unloadWaiting(state)
    goOn(state)
    if (side.watchNow) watch(state)
  }
  state.now = until
}
