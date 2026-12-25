// Le partite pronte come le scrive il formato dei salvataggi di adesso (docs/TECNICA.md, 12).
import { openReady, READY } from '../../../src/ready'
import { FORMAT, pack } from '../../../src/rules'

/** `first-day.format-1.json`: il nome dice di quale partita e di quale formato è. */
export const frozenGames = (): { readonly file: string; readonly text: string }[] =>
  READY.map(({ name }) => ({ file: `${name}.format-${FORMAT}.json`, text: `${JSON.stringify(pack(openReady(name)))}\n` }))
