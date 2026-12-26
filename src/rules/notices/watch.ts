// Quando si guarda che cosa non va (docs/tecnica/regole.md, 10): a ogni minuto di gioco, dopo ogni comando, e appena succede una cosa che
// si deve vedere subito. Avvisi e icone si guardano insieme (SC-132).
import { beside } from '../beside'
import type { State } from '../state'
import { showIcons } from './icons'
import { compare } from './notices'
import { finishedOf, troublesOf } from './troubles'

export function watch(state: State): void {
  beside(state).watchNow = false
  const finished = finishedOf(state)
  compare(state, troublesOf(state, finished))
  showIcons(state, finished)
}
