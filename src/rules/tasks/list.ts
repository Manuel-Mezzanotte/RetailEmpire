// La lista dei lavori (PA-32, PA-34, PA-128): in che ordine stanno gli incarichi di una persona. Il primo è quello in corso, gli altri
// aspettano. Qui si decide solo l'ordine: chi comincia e chi si interrompe lo dice tasks.ts.
import { TASKS_WAITING } from '../../catalog'
import type { Id } from '../../shared/basics'
import type { Reason } from '../../shared/reasons'
import { canonical } from '../saves/canonical'
import type { PersonState, State, TaskState, Trip } from '../state'

/** Gli incarichi di una persona, dal primo. */
export const tasksOf = ({ tasks }: Pick<State, 'tasks'>, { id }: Pick<PersonState, 'id'>): readonly TaskState[] => tasks.filter(({ who }) => who === id)
/** Che cosa sta facendo una persona; `undefined` se non ha niente da fare. */
export const taskOf = ({ tasks }: Pick<State, 'tasks'>, { id }: Pick<PersonState, 'id'>): TaskState | undefined => tasks.find(({ who }) => who === id)
/** Gli incarichi in corso, uno a persona. Di uno che aspetta non si occupa ancora nessuno (PA-129). */
export const underway = (state: State): readonly TaskState[] => state.tasks.filter((task) => taskOf(state, { id: task.who }) === task)

/** Un collo, e l'incarico per cui lo porta. */
export interface Crate { readonly task: TaskState; readonly trip: Trip }
/** Il collo di cui si occupa adesso chi ne porta: prima li prende tutti, poi li posa nell'ordine della lista (ME-58). */
export function crateNow(state: Pick<State, 'tasks'>, person: Pick<PersonState, 'id'>): Crate | undefined {
  const crates = tasksOf(state, person).flatMap((task) => task.trips.map((trip) => ({ task, trip })))
  return crates.find(({ trip }) => trip.take.length > 0) ?? crates.at(0)
}

const isServing = ({ work }: TaskState): boolean => work.kind === 'serve'
/**
 * L'ordine voluto, con «Servi» al suo posto (PA-34): quello in corso finisce appena un altro gli passa davanti; uno che aspetta sta per
 * ultimo, se non è il primo. `now` è quello che era in corso.
 */
function settled([first, ...rest]: readonly TaskState[], now: TaskState | undefined): readonly TaskState[] {
  if (!first) return []
  const left = rest.filter((task) => !(isServing(task) && task === now))
  return [first, ...left.filter((task) => !isServing(task)), ...left.filter(isServing)]
}

/**
 * Con un incarico nuovo. Va in fondo; davanti a chi serve, che così ha finito. Di «Servi» ce n'è uno solo, e un altro prende il suo posto.
 * «Rimetti a posto» parla di ciò che si ha in mano: va per primo, e i lavori che portavano quella merce, `carrying`, escono (PA-128).
 */
export function withNew(list: readonly TaskState[], task: TaskState, carrying: readonly TaskState[]): readonly TaskState[] {
  const now = list.at(0)
  if (task.work.kind === 'putBack') return settled([task, ...list.filter((other) => !carrying.includes(other))], now)
  if (isServing(task) && list.some(isServing)) return list.map((other) => (isServing(other) ? task : other))
  return settled(now && isServing(now) && !isServing(task) ? [task, ...list] : [...list, task], now)
}
/** Con un incarico davanti a un altro, o in fondo. */
export function withMoved(list: readonly TaskState[], task: TaskState, before: TaskState | null): readonly TaskState[] {
  if (task === before) return list
  const others = list.filter((other) => other !== task), last = others.at(-1)
  // in fondo vuol dire prima di «Servi»: niente gli va oltre
  const next = before ?? (last && isServing(last) && last !== list[0] ? last : null)
  return settled(others.toSpliced(next ? others.indexOf(next) : others.length, 0, task), list.at(0))
}

/** Perché un lavoro non entra nella lista; `null` se entra. `work` è come starebbe nella partita. */
export function whyNotList(state: State, person: PersonState, work: TaskState['work']): Reason | null {
  const list = tasksOf(state, person), its = canonical(work)
  if (list.some((task) => canonical(task.work) === its)) return { code: 'work.listed' }
  // uno che prende il posto di un altro non allunga niente
  const long = withNew(list, { id: 0, work, who: person.id, trips: [], toFill: null }, []).length
  return work.kind !== 'putBack' && long > list.length && long > 1 + TASKS_WAITING ? { code: 'work.full' } : null
}
/** Perché un incarico non si può mettere lì; `null` se si può. «Servi» si fa subito o resta in fondo (PA-34). */
export function whyNotMove(state: State, person: PersonState, id: Id, to: Id | null): Reason | null {
  const list = tasksOf(state, person), task = list.find((one) => one.id === id), before = to === null ? null : list.find((one) => one.id === to)
  if (!task || before === undefined) return { code: 'gone' }
  if (!isServing(task) || before === task) return null
  return task !== list[0] && (before === null || before === list[0]) ? null : { code: 'impossible' }
}
