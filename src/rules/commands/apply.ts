// Applicare una mossa: tutta o niente (docs/tecnica/regole.md, 11).
import type { Command } from '../../shared/commands'
import type { Reply } from '../../shared/reasons'
import type { State } from '../state'
import { furnitureBuy } from './furniture-buy'
import { furnitureMove } from './furniture-move'
import { furnitureSell } from './furniture-sell'
import { ownerGo } from './owner-go'
import { ownerStop } from './owner-stop'
import { ownerWork } from './owner-work'
import type { CommandName, CommandOf, Rule } from './rule'
import { timePause } from './time-pause'

/** Le mosse costruite. Le altre di formati.md, 2 arrivano con i loro giri. */
const RULES: { readonly [Name in CommandName]?: Rule<Name> } = {
  'time.pause': timePause, 'furniture.buy': furnitureBuy, 'furniture.move': furnitureMove, 'furniture.sell': furnitureSell,
  'owner.go': ownerGo, 'owner.stop': ownerStop, 'owner.work': ownerWork,
}
const ruleFor = <Name extends CommandName>(command: CommandOf<Name>): Rule<Name> | undefined => RULES[command.do as Name] as Rule<Name> | undefined

/** Un comando rifiutato non ha cambiato niente (ME-102). Uno che non c'è si rifiuta: è un difetto del tablet, non delle regole. */
export function apply(state: State, command: Command): Reply {
  const rule = ruleFor(command)
  if (!rule) return { ok: false, why: { code: 'impossible' } }
  const why = rule.check(state, command)
  if (why) return { ok: false, why }
  const made = rule.run(state, command)
  return typeof made === 'number' ? { ok: true, made } : { ok: true }
}
