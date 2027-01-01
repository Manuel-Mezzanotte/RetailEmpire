// Che cosa sta facendo il proprietario, in una riga: si legge nella sua scheda (SC-59), e nella fotografia di chi non ha trovato qualcosa (CL-99).
import type { OwnerSaying } from '../../shared/pages/saying'
import { ownerOf } from '../people/owner'
import { named } from '../plan/names'
import { handsOf, tripsOf } from '../goods/hands'
import { getById, type PersonState, type State, type TaskState, type Trip } from '../state'
import { crateNow, taskOf } from './list'
import { isGoingHome } from './trips'

export function ownerSays(state: State): OwnerSaying {
  const person = ownerOf(state), task = taskOf(state, person), { gesture } = person
  // cominciato uno scontrino lo finisce sempre, anche se gli si è già detto di fermarsi o di fare altro (PA-33): finché dura si legge quello
  if (gesture?.kind === 'scan' && task?.work.kind !== 'serve') return { code: 'owner.finishing', furniture: named(getById(state.furniture, gesture.checkout, 'la cassa')) }
  return task ? about(state, person, task) : { code: person.goal !== null ? 'owner.going' : 'owner.idle' }
}

function about(state: State, person: PersonState, { work }: TaskState): OwnerSaying {
  if (work.kind === 'build') return { code: 'owner.build', furniture: named(getById(state.furniture, work.furniture, 'il pacco')) }
  if (work.kind === 'serve') return { code: 'owner.serve', furniture: named(getById(state.furniture, work.station, 'la cassa')) }
  const crate = crateNow(state, person)
  if (!crate) throw new Error(`pagine: di «${work.kind}» non si sa che cosa dire`)
  const trips = tripsOf(state, person)
  return aboutTrip(person, trips, trips.indexOf(crate.trip))
}
/**
 * Conta il collo di cui si occupa adesso, non il lavoro: per rifornire un ripiano a volte bisogna prima liberarlo (ME-50), o rimettere a posto ciò
 * che si ha in mano (ME-65), e il secondo collo può essere già del lavoro dopo (ME-58).
 */
function aboutTrip(person: PersonState, trips: readonly Trip[], which: number): OwnerSaying {
  const { product, take, put: [{ place }] } = trips[which]
  if (isGoingHome(person, trips, which)) return { code: 'owner.putBack', product }
  if (place.at === 'onShelf') return { code: 'owner.restock', product }
  // nel retro ci va ciò che viene da un ripiano, o dallo scarico
  const from = take.length > 0 ? take[0].place : handsOf(person.goods, trips).of[which].at(0)?.home
  return { code: from?.at === 'atDock' ? 'owner.store' : 'owner.takeBack', product }
}
