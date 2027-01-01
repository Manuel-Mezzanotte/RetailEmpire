// Il processo delle regole: gira accanto alla pagina, e la grafica non lo aspetta mai (docs/TECNICA.md, 1). Qui si collegano le parti:
// le buste, l'orologio e le regole.
import { check, readPage, type State } from '../rules'
import type { FromRules, ToRules } from '../shared/envelopes'
import { inPieces, Loop } from './loop'
import { RulesProcess } from './process'
import { report } from './report'

/** Ciò che un processo separato ha del browser. TypeScript qui conosce solo la pagina, che si parla in un altro modo. */
interface Here {
  onmessage: ((event: MessageEvent<ToRules>) => void) | null
  postMessage(message: FromRules, give: ArrayBuffer[]): void
}
const here = self as unknown as Here

const rules = new RulesProcess({
  post: (message, give) => here.postMessage(message, give),
  report,
  build: process.env.NEXT_PUBLIC_BUILD ?? 'dev',
  readPage,
  check: process.env.NODE_ENV === 'development' ? check : null,
})
const loop = new Loop((steps, pace) => {
  rules.run(steps, pace)
  loop.run(rules.running)
})
here.onmessage = ({ data }) => {
  const wasSkipping = rules.skipping
  rules.hear(data)
  loop.run(rules.running)
  if (rules.skipping && !wasSkipping) inPieces((enough) => {
    rules.skip(enough)
    loop.run(rules.running)
    return rules.skipping
  })
}

/** Le partite pronte: le accende solo il processo delle pagine di sviluppo, che è un altro file. Online non ci sono (docs/TECNICA.md, 12). */
export function allowReady(open: (name: string) => State): void { rules.openReady = open }
