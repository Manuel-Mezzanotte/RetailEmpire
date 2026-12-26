// Aver letto degli avvisi (SC-126). È una mossa come le altre: cambia la partita, e il giornale la deve sapere.
import { read } from '../notices/notices'
import { list, whole } from '../saves/shape'
import { rule } from './rule'

export const noticeRead = rule<'notice.read'>({
  parts: { notices: list(whole) },
  check: () => null,
  run: (state, { notices }) => read(state, notices),
})
