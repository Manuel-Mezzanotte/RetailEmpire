// Com'è fatta una mossa (docs/tecnica/regole.md, 11): un file per comando, con la sua forma e due funzioni.
import type { Id } from '../../shared/basics'
import type { Command } from '../../shared/commands'
import type { Reason } from '../../shared/reasons'
import type { Parts } from '../saves/shape'
import type { State } from '../state'

export type CommandName = Command['do']
export type CommandOf<Name extends CommandName> = Extract<Command, { do: Name }>

export interface Rule<Name extends CommandName> {
  /** I pezzi di cui è fatta. Se ne manca uno, o se uno è di un altro tipo, si rifiuta senza guardare altro. */
  readonly parts: Parts<Omit<CommandOf<Name>, 'do'>>
  /** Guarda e basta: un motivo, o `null` se si può. È la stessa funzione che spegne il pulsante nel tablet (SC-10). */
  check(state: State, command: CommandOf<Name>): Reason | null
  /** Qui non si può più dire di no. Dà l'id della cosa nata, se ne nasce una. */
  run(state: State, command: CommandOf<Name>): Id | void
}
export const rule = <Name extends CommandName>(its: Rule<Name>): Rule<Name> => its
