// La scheda del proprietario (SC-59): che cosa fa, che cosa ha in mano, e come si ferma.
import type { OwnerPage } from '../../shared/pages/owner'
import type { Saying } from '../../shared/pages/saying'
import { unitsOf } from '../goods/move'
import { samePlace } from '../goods/stay'
import { ownerOf } from '../people/owner'
import { named } from '../plan/names'
import { getById, type PersonState, type State, type TaskState, type Trip } from '../state'
import { whyNotWork } from '../tasks/jobs'
import { taskOf } from '../tasks/tasks'
import { HIDDEN } from './parts'

export function owner(state: State): OwnerPage {
  const person = ownerOf(state), task = taskOf(state, person), isBusy = task !== undefined || person.goal !== null, { gesture } = person
  // cominciato uno scontrino lo finisce sempre, anche se gli si è già detto di fermarsi o di fare altro (PA-33): finché dura si legge quello
  const finishing = gesture?.kind === 'scan' && task?.work.kind !== 'serve' ? named(getById(state.furniture, gesture.checkout, 'la cassa')) : null
  const canPutBack = person.goods.length > 0 && task?.work.kind !== 'putBack'
  return {
    page: 'owner', at: state.now,
    says: finishing ? { code: 'owner.finishing', furniture: finishing } : task ? about(state, person, task) : { code: isBusy ? 'owner.going' : 'owner.idle' },
    holds: [...new Set(person.goods.map(({ product }) => product))].map((product) => ({ product, units: unitsOf(person.goods, product) })),
    can: { stop: isBusy ? null : HIDDEN, putBack: canPutBack ? whyNotWork(state, person, { kind: 'putBack' }) : HIDDEN },
  }
}

function about(state: State, person: PersonState, { work, trip }: TaskState): Saying {
  if (work.kind === 'build') return { code: 'owner.build', furniture: named(getById(state.furniture, work.furniture, 'il pacco')) }
  if (work.kind === 'serve') return { code: 'owner.serve', furniture: named(getById(state.furniture, work.station, 'la cassa')) }
  if (!trip) throw new Error(`pagine: di «${work.kind}» non si sa che cosa dire`)
  return aboutTrip(person, trip)
}
/** Conta il viaggio, non il lavoro: per rifornire un ripiano a volte bisogna prima liberarlo (ME-50), o rimettere a posto ciò che si ha in mano (ME-65). */
function aboutTrip({ goods }: PersonState, { product, take, put: [{ place }] }: Trip): Saying {
  if (goods.some(({ home }) => samePlace(home, place))) return { code: 'owner.putBack', product }
  if (place.at === 'onShelf') return { code: 'owner.restock', product }
  // nel retro ci va ciò che viene da un ripiano, o dallo scarico
  const from = take.length > 0 ? take[0].place : goods[0].home
  return { code: from?.at === 'atDock' ? 'owner.store' : 'owner.takeBack', product }
}
