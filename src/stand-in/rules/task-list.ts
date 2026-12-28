// La lista dei lavori del proprietario (PA-128): il primo è quello in corso, gli altri aspettano. Che cosa si può fare, e come, è in work.ts.
import type { Id } from '../../shared/basics'
import type { OwnerWork } from '../../shared/commands'
import type { TaskItem } from '../../shared/pages/tasks'
import type { Reason, Reply } from '../../shared/reasons'
import { named, type FakeShop } from './shop'
import { firstTrip, whyNot } from './work'

export interface Listed { readonly id: Id; readonly job: OwnerWork }

/** Quanti possono aspettare, oltre a quello in corso. */
const WAITING = 10
const DONE: Reply = { ok: true }
const no = (code: 'gone' | 'impossible'): Reply => ({ ok: false, why: { code } })
const same = (one: OwnerWork, other: OwnerWork): boolean => JSON.stringify(one) === JSON.stringify(other)

/** Perché un lavoro non si può aggiungere, anche se si potrebbe fare: c'è già, o la lista è piena. «Rimetti a posto» passa sempre davanti, e non aspetta. */
export function whyNotListed({ list }: FakeShop, work: OwnerWork): Reason | null {
  if (list.slice(1).some(({ job }) => same(job, work))) return { code: 'work.listed' }
  return work.kind !== 'putBack' && list.length > WAITING ? { code: 'work.full' } : null
}

/** Comincia subito, o va in fondo: sempre prima di un «Servi» che aspetta (PA-32, PA-34). */
export function give(shop: FakeShop, work: OwnerWork): void {
  const { list } = shop, [current] = list, given: Listed = { id: shop.newId(), job: work }
  if (work.kind === 'putBack') setList(shop, [given, ...list.slice(1)])
  // chi sta servendo passa al lavoro nuovo, e quel «Servi» è finito
  else if (!current || current.job.kind === 'serve') setList(shop, [given, ...list.slice(1)])
  else setList(shop, withServeLast([...list, given]))
}
export function sort(shop: FakeShop, id: Id, before: Id | null): Reply {
  const { list } = shop, moved = list.find((one) => one.id === id), others = list.filter((one) => one !== moved)
  if (!moved || (before !== null && !list.some((one) => one.id === before))) return no('gone')
  if (before === id) return DONE
  const at = before === null ? others.length : others.findIndex((one) => one.id === before)
  if (moved.job.kind === 'serve' && at > 0 && at < others.length) return no('impossible')
  setList(shop, withServeLast([...others.slice(0, at), moved, ...others.slice(at)]))
  return DONE
}
export function drop(shop: FakeShop, id: Id): Reply {
  if (!shop.list.some((one) => one.id === id)) return no('gone')
  setList(shop, shop.list.filter((one) => one.id !== id))
  return DONE
}
/** Un arredo venduto porta via i suoi lavori (PA-129). */
export function dropAbout(shop: FakeShop, furniture: Id): void {
  setList(shop, shop.list.filter(({ job }) => ('furniture' in job ? job.furniture : 'station' in job ? job.station : null) !== furniture))
}
/** Il lavoro è finito: si passa al prossimo che adesso si può fare. */
export function next(shop: FakeShop): void {
  const left = shop.list.slice(1), at = left.findIndex(({ job }) => whyNot(shop, job) === null)
  shop.list = []
  if (at >= 0) setList(shop, left.slice(at))
}

/** Il primo può essere «Servi»; se aspetta, invece, sta in fondo. */
const withServeLast = ([first, ...rest]: readonly Listed[]): readonly Listed[] => [first, ...rest.filter(({ job }) => job.kind !== 'serve'), ...rest.filter(({ job }) => job.kind === 'serve')]
function setList(shop: FakeShop, list: readonly Listed[]): void {
  const before = shop.list.at(0), first = list.at(0)
  shop.list = list
  if (first?.id !== before?.id) shop.ask(first?.job ?? { kind: 'stop' })
}

/** Su che cosa si lavora: la figurina e il nome nella lista (SC-231). */
export function subjectOf(shop: FakeShop, { id, job }: Listed): TaskItem['on'] {
  const piece = shop.byId('furniture' in job ? job.furniture : 'station' in job ? job.station : null)
  if (job.kind === 'restockProduct') return { product: job.product }
  if (piece) return named(piece)
  // il viaggio in corso; per uno che aspetta, il primo che farebbe adesso
  const product = shop.list[0].id === id ? shop.trip : firstTrip(shop, job)
  return product === null ? null : { product }
}
