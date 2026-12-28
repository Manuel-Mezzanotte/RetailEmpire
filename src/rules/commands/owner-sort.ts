// Cambia l'ordine della lista dei lavori (PA-128, SC-231).
import { ownerOf } from '../people/owner'
import { maybe, whole } from '../saves/shape'
import { whyNotMove } from '../tasks/list'
import { moveTask } from '../tasks/tasks'
import { rule } from './rule'

export const ownerSort = rule<'owner.sort'>({
  parts: { task: whole, before: maybe(whole) },
  check: (state, { task, before }) => whyNotMove(state, ownerOf(state), task, before),
  run(state, { task, before }) { moveTask(state, ownerOf(state), task, before) },
})
