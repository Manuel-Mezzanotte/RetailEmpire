// La ✕ su un lavoro della lista (PA-128, SC-231).
import { ownerOf } from '../people/owner'
import { whole } from '../saves/shape'
import { tasksOf } from '../tasks/list'
import { dropTask } from '../tasks/tasks'
import { rule } from './rule'

export const ownerDrop = rule<'owner.drop'>({
  parts: { task: whole },
  check: (state, { task }) => (tasksOf(state, ownerOf(state)).some(({ id }) => id === task) ? null : { code: 'gone' }),
  run(state, { task }) { dropTask(state, ownerOf(state), task) },
})
