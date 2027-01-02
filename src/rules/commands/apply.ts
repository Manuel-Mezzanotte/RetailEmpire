// Applicare una mossa: tutta o niente (docs/tecnica/regole.md, 11).
import type { Command } from '../../shared/commands'
import type { Reply } from '../../shared/reasons'
import { beside } from '../beside'
import { unloadWaiting } from '../goods/deliveries'
import { goOn } from '../hours/opening'
import { skippingTo } from '../hours/skip'
import { watch } from '../notices/watch'
import { isPlain } from '../saves/plain'
import { object, text, type Parts } from '../saves/shape'
import type { State } from '../state'
import { buildingGrow } from './building-grow'
import { buildingShrink } from './building-shrink'
import { furnitureBuy } from './furniture-buy'
import { furnitureMove } from './furniture-move'
import { furnitureSell } from './furniture-sell'
import { goodsOrder } from './goods-order'
import { lotBuy } from './lot-buy'
import { noticeRead } from './notice-read'
import { ownerDrop } from './owner-drop'
import { ownerGo } from './owner-go'
import { ownerSort } from './owner-sort'
import { ownerStop } from './owner-stop'
import { ownerWork } from './owner-work'
import { paint } from './paint'
import { priceSet } from './price-set'
import type { CommandName, CommandOf, Rule } from './rule'
import { roomUse } from './room-use'
import { shelfAssign } from './shelf-assign'
import { shopClose } from './shop-close'
import { shopColors } from './shop-colors'
import { shopHours } from './shop-hours'
import { shopName } from './shop-name'
import { shopOpen } from './shop-open'
import { stockLimits } from './stock-limits'
import { timePause } from './time-pause'
import { timeSkip } from './time-skip'
import { wallMove } from './wall-move'
import { wallPut } from './wall-put'
import { wallRemove } from './wall-remove'

/** Le mosse costruite. Le altre di formati.md, 2 arrivano con i loro giri. */
const RULES: { readonly [Name in CommandName]?: Rule<Name> } = {
  'time.pause': timePause, 'time.skip': timeSkip, 'shop.open': shopOpen, 'shop.close': shopClose, 'shop.hours': shopHours, 'furniture.buy': furnitureBuy, 'furniture.move': furnitureMove, 'furniture.sell': furnitureSell,
  'shop.name': shopName, 'shop.colors': shopColors, paint, 'wall.put': wallPut, 'wall.move': wallMove, 'wall.remove': wallRemove,
  'lot.buy': lotBuy, 'building.grow': buildingGrow, 'building.shrink': buildingShrink, 'room.use': roomUse,
  'goods.order': goodsOrder, 'price.set': priceSet, 'stock.limits': stockLimits, 'shelf.assign': shelfAssign, 'owner.go': ownerGo, 'owner.stop': ownerStop, 'owner.work': ownerWork,
  'owner.sort': ownerSort, 'owner.drop': ownerDrop, 'notice.read': noticeRead,
}
/** `null` se una mossa così non c'è, o se è fatta male: è un difetto di chi la manda, non delle regole. */
function ruleFor<Name extends CommandName>(command: CommandOf<Name>): Rule<Name> | null {
  if (!isPlain(command) || !Object.hasOwn(RULES, command.do)) return null
  const rule = RULES[command.do as Name] as Rule<Name>, whole = { do: text, ...rule.parts } as Parts<object>
  return object(whole)(command, true) === null ? rule : null
}

/** Un comando rifiutato non ha cambiato niente (ME-102). */
export function apply(state: State, command: Command): Reply {
  // un salto non si ferma a metà, e intanto non si tocca niente (PA-84)
  const rule = skippingTo(state) === null ? ruleFor(command) : null
  if (!rule) return { ok: false, why: { code: 'impossible' } }
  const why = rule.check(state, command)
  if (why) return { ok: false, why }
  const made = rule.run(state, command)
  beside(state).toBuild = null
  // la partita resta quella di chi avesse aspettato: non si guarda nemmeno che cosa non va, un attimo prima del minuto (PA-80)
  if (command.do === 'time.skip') return { ok: true }
  unloadWaiting(state)
  goOn(state)
  watch(state)
  return typeof made === 'number' ? { ok: true, made } : { ok: true }
}
