// La lista dei lavori del proprietario (PA-128, SC-231).
import type { Id } from '../../shared/basics'
import type { TaskItem, TasksPage } from '../../shared/pages/tasks'
import { ownerOf } from '../people/owner'
import { named } from '../plan/names'
import { findById, getById, type FurnitureState, type PersonState, type State, type TaskState } from '../state'
import { anew } from '../goods/reserved'
import { carryingFor } from '../tasks/jobs'

export function tasks(state: State): TasksPage {
  const person = ownerOf(state), own = state.tasks.filter(({ who }) => who === person.id)
  return { page: 'tasks', at: state.now, tasks: own.map((task) => ({ id: task.id, work: task.work.kind, on: subjectOf(state, person, task) })) }
}

/** Su che cosa si lavora: un arredo o, se si porta della merce, il suo prodotto. Chi rifornisce ripiani di prodotti diversi lavora su tutto l'arredo. */
function subjectOf(state: State, person: PersonState, task: TaskState): TaskItem['on'] {
  const { work } = task, piece = (id: Id): FurnitureState => getById(state.furniture, id, 'l’arredo'), carried = task.trips.at(0)
  // l'arredo è stato venduto, e la merce che era in mano sta tornando al suo posto: di quel lavoro resta solo lei (PA-129)
  if ((work.kind === 'restock' || work.kind === 'takeBack') && !findById(state.furniture, work.furniture)) return carried ? { product: carried.product } : null
  switch (work.kind) {
    case 'build': case 'takeBack': return named(piece(work.furniture))
    case 'serve': return named(piece(work.station))
    case 'restock': {
      const { shelves } = piece(work.furniture), products = new Set(work.shelves.flatMap((shelf) => shelves[shelf - 1]?.label ?? []))
      const [product] = products
      return products.size === 1 ? { product } : named(piece(work.furniture))
    }
    case 'restockProduct': return { product: work.product }
    // il collo di cui si occupa; per uno che aspetta, il primo che prenderebbe adesso
    case 'putBack': case 'store': {
      const trip = carried ?? carryingFor(work)?.plan(state, person, work, [], anew(person)) ?? null
      return trip && { product: trip.product }
    }
  }
}
