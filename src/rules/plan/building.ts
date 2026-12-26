// Montare un pacco (CO-61, CO-62): quanto ne manca, e quando è pronto. I minuti sono di chi lavora al 100%, come il proprietario (PA-36).
import type { Time } from '../../shared/basics'
import { beside } from '../beside'
import { furnitureReady } from '../notices/events'
import type { FurnitureState, State } from '../state'
import { furnitureLook } from '../view/looks'
import { tell } from '../view/news'
import { waitingFor } from './waiting'

/** Quanto ne mancava quando qualcuno ha cominciato, o si è fermato. Mai meno di niente: se un aggiornamento ha accorciato i minuti può essere già finito. */
export const toBuild = ({ model, built }: FurnitureState): Time => Math.max(0, waitingFor(model).building - built)
/** Quanto ne manca in questo istante: conta anche ciò che sta facendo chi lo monta adesso. */
export function leftToBuild({ people, now }: State, furniture: FurnitureState): Time {
  const builder = people.find(({ gesture }) => gesture?.kind === 'build' && gesture.furniture === furniture.id)
  return Math.max(0, toBuild(furniture) - (builder ? now - builder.since : 0))
}

/** Chi lo montava smette prima della fine: il lavoro fatto resta, e chi riprende parte da lì (CO-62). */
export function keepBuilt(state: State, furniture: FurnitureState, done: Time): void {
  furniture.built += done
  tellLook(state, furniture)
}
/** È montato, e da adesso si usa (CO-55). Occupava già le sue caselle, quindi si cammina come prima; ma in magazzino c'è più posto. */
export function finishBuilding(state: State, furniture: FurnitureState): void {
  furniture.state = 'ready'
  furniture.built = 0
  const own = beside(state)
  own.roomFreed = true
  own.watchNow = true
  // ciò che si ricava dalla pianta conta solo gli arredi pronti, come le file delle casse: si rifà
  own.plan = null
  tellLook(state, furniture)
  furnitureReady(state, furniture)
}
const tellLook = (state: State, furniture: FurnitureState): void =>
  tell(state, { is: 'furniture', at: state.now, slot: beside(state).furniture.of(furniture.id), now: furnitureLook(furniture) })
