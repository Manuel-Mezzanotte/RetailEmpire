// Tutto ciò che `npm run catalog` guarda prima di scrivere, e come racconta ciò che non va (docs/TECNICA.md, 4).
import type { PaintNames } from '../../../src/shared/models'
import { CHECKS, run } from './checks'
import type { Files } from './csv'
import { show, type Problem } from './problems'
import type { Catalog } from './transform'
import { View, type Documents } from './view'

interface Failure { readonly what: string; readonly problems: readonly Problem[] }
export interface Report {
  readonly failures: readonly Failure[]
  /** Se si è arrivati in fondo. Quando una cella non si legge ci si ferma prima: tutto il resto direbbe cose false. */
  readonly complete: boolean
  readonly passed: number
  /** I controlli che vogliono la guida, i capitoli o CATALOGO.md: dentro Docker non ci sono. */
  readonly skipped: number
  /** Gli elenchi del gioco. Si fanno solo se qualcuno li chiede: da un file che non si legge non ne esce niente. */
  readonly catalog: Catalog
}

/** Di ogni controllo si scrivono i primi: chi ne rompe mille di solito ha sbagliato una cosa sola. */
const AT_MOST = 25
const TABLES = 'Le tabelle di CATALOGO.md'

export function inspect(files: Files, paint: PaintNames, documents?: Documents): Report {
  const view = new View(files, paint, documents), failures: Failure[] = []
  let passed = 0, skipped = 0
  const [columns, ...rest] = CHECKS, isFormat = rest.filter(({ group }) => group === 'Formato'), others = rest.filter(({ group }) => group !== 'Formato')
  const report = (complete: boolean): Report => ({ failures, complete, passed, skipped, get catalog() { return view.game().catalog } })

  for (const stage of [[columns], isFormat, 'transform', others] as const) {
    if (stage === 'transform') {
      const { problems } = view.game()
      if (problems.length) failures.push({ what: 'Dai file al gioco: ogni parola e ogni nome sono conosciuti', problems })
    } else for (const check of stage) {
      const problems = run(check, view)
      if (problems === null) skipped++
      else if (problems.length === 0) passed++
      else failures.push({ what: `[${check.group}] ${check.says}`, problems })
    }
    if (failures.length && stage !== others) return report(false)
  }
  return report(true)
}

/** Ciò che si legge nel terminale quando qualcosa non va. */
export function explain({ failures }: Report): string {
  const count = failures.reduce((sum, { problems }) => sum + problems.length, 0)
  const parts = failures.map(({ what, problems }) => [
    what, ...problems.slice(0, AT_MOST).map((problem) => `- ${show(problem)}`), ...(problems.length > AT_MOST ? [`  … e altri ${problems.length - AT_MOST}`] : []),
    ...(what.includes(TABLES) ? ['  Se nei file è giusto, la pagina la riscrive `npm run catalog -- --page`.'] : []),
  ].join('\n'))
  return [`Catalogo: ${count === 1 ? 'c’è un errore' : `ci sono ${count} errori`}. Finché non si correggono il gioco resta con quello di prima.`, ...parts].join('\n\n')
}
