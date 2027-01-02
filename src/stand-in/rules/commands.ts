// Che cosa fa ogni comando nel negozio finto. I conti che il giocatore ha letto, il carrello e la vendita, sono quelli delle loro pagine:
// così la pagina e il comando non dicono mai due cose diverse.
import { LOTS, getFurniture, getGoods, minutes, misfit } from '../../catalog'
import { checkLot, checkWall, lotPrice, planFrom, wallWork } from '../../rules/placement'
import type { CatalogId } from '../../shared/basics'
import type { Command } from '../../shared/commands'
import type { Reason, Reply } from '../../shared/reasons'
import { paintWith } from '../../world'
import { nextOpening } from './hours'
import { cartOf } from './pages/cart'
import { whyNotOpen, whyNotSkip } from './pages/opening'
import { replacing } from './pages/replace'
import { emptied, saleOf, whyNotMove } from './pages/sale'
import { whyNotLimits } from './reorder'
import { OWNER, isCheckout, isRack, named, type FakeShop, type Piece } from './shop'
import { beginSkip } from './skip'
import { Stores } from './stores'
import { drop, dropAbout, give, sort, whyNotListed } from './task-list'
import { whyNot } from './work'

type Of<Do extends Command['do']> = Extract<Command, { readonly do: Do }>

const DONE: Reply = { ok: true }
const no = (why: Reason): Reply => ({ ok: false, why })
const GONE = no({ code: 'gone' })

export function answer(shop: FakeShop, command: Command): Reply {
  switch (command.do) {
    case 'time.pause':
      shop.paused = command.on
      return DONE
    case 'shop.open': return openShop(shop)
    case 'shop.close':
      if (!shop.isOpen) return no({ code: 'impossible' })
      shop.setOpen(false)
      return DONE
    case 'shop.hours':
      shop.week = command.week
      return DONE
    case 'time.skip': return skip(shop, command)
    case 'furniture.buy': return { ok: true, made: shop.buy(command.model, command.place, command.cost) }
    case 'furniture.move': return move(shop, command)
    case 'furniture.sell': return sell(shop, command)
    case 'furniture.replace': return replace(shop, command)
    case 'lot.buy': return buyLot(shop, command)
    case 'truckWay.remove':
      shop.rebuild({ ...shop.structure, truckPath: [] })
      return DONE
    case 'goods.order': return order(shop, command)
    case 'shelf.assign': return assign(shop, command)
    case 'stock.limits': return limit(shop, command)
    case 'owner.go': {
      if (!shop.wayFor(shop.person(OWNER), command.to)) return no({ code: 'walk.noWay' })
      shop.list = []
      shop.ask({ kind: 'go', to: command.to })
      return DONE
    }
    case 'owner.work': {
      const { work } = command
      // un clic doppio non lo ferma e non lo fa ricominciare: lo sta già facendo
      if (JSON.stringify(shop.work) === JSON.stringify(work)) return DONE
      const why = whyNotListed(shop, work) ?? whyNot(shop, work)
      if (why) return no(why)
      give(shop, work)
      return DONE
    }
    case 'owner.sort': return sort(shop, command.task, command.before)
    case 'owner.drop': return drop(shop, command.task)
    case 'owner.stop':
      shop.list = []
      shop.ask({ kind: 'stop' })
      return DONE
    case 'paint': {
      const { structure, changed } = paintWith(shop.structure, command.spots, command.tint)
      if (changed.length) shop.rebuild(structure)
      return DONE
    }
    case 'wall.put': return putWall(shop, command)
    case 'shop.name':
      shop.rename(command.name)
      return DONE
    case 'shop.colors':
      shop.recolor(command.main, command.second)
      return DONE
    case 'notice.read':
      shop.bell.read(shop, command.notices)
      return DONE
    // gli altri si accettano e basta: arrivano con il loro giro
    default: return DONE
  }
}

function openShop(shop: FakeShop): Reply {
  const why = whyNotOpen(shop)
  if (why) return no(why)
  shop.setOpen(true)
  return DONE
}

/** Qui comincia e basta: il tempo lo fa correre `advance`, un pezzo alla volta. */
function skip(shop: FakeShop, { before }: Of<'time.skip'>): Reply {
  const opens = nextOpening(shop.week, shop.now), why = whyNotSkip(shop)
  if (why || opens === null) return no(why ?? { code: 'skip.noOpening' })
  const until = opens - minutes(before)
  if (until <= shop.now) return no({ code: 'skip.passed' })
  shop.skip = beginSkip(shop, until)
  return DONE
}

/** L'effetto è subito, e la merce va con lui (CO-65, CO-66). Dove si può posare qui non si guarda: lo dicono le regole vere. */
function move(shop: FakeShop, { furniture, place }: Of<'furniture.move'>): Reply {
  const piece = shop.byId(furniture)
  if (!piece) return GONE
  const why = whyNotMove(shop, piece)
  if (why) return no(why)
  shop.change(piece, { ...piece.look, place })
  return DONE
}

function sell(shop: FakeShop, { furniture, value }: Of<'furniture.sell'>): Reply {
  const piece = shop.byId(furniture)
  if (!piece) return GONE
  const { value: now, can } = saleOf(shop, piece), { stores } = emptied(shop, piece)
  if (can.sell) return no(can.sell)
  if (value !== now) return no({ code: 'cost.changed', now })
  shop.change(piece, null)
  dropAbout(shop, furniture)
  shop.store(stores)
  shop.earn(now)
  return DONE
}

/** «Sostituisci» (CO-78): prima entra ciò che torna del vecchio, poi si paga il nuovo. Dove si può posare lo dicono le regole vere. */
function replace(shop: FakeShop, { furniture, model, place, cost, value }: Of<'furniture.replace'>): Reply {
  const piece = shop.byId(furniture)
  if (!piece) return GONE
  const { quote, can } = replacing(shop, piece, model), why = can.replace ?? (quote ? quote.can.buy : { code: 'impossible' as const })
  if (why) return no(why)
  if (cost !== quote!.price) return no({ code: 'cost.changed', now: quote!.price })
  const sold = sell(shop, { do: 'furniture.sell', furniture, value })
  return sold.ok ? { ok: true, made: shop.buy(model, place, cost) } : sold
}

/** Che cosa è aperto e quanto costa lo dicono le regole vere (CO-15). */
function buyLot(shop: FakeShop, { lot, cost }: Of<'lot.buy'>): Reply {
  const { lots } = shop.structure, why = checkLot({ lots }, lot, shop.balance)
  if (why) return no(why)
  const now = lotPrice(LOTS[lot])
  if (cost !== now) return no({ code: 'cost.changed', now })
  shop.earn(-now)
  shop.rebuild({ ...shop.structure, lots: [...lots, lot].toSorted((a, b) => a - b) })
  return DONE
}

/** Che cosa copre e quanto torna lo dicono le regole vere (CO-128). */
function putWall(shop: FakeShop, { piece, at }: Of<'wall.put'>): Reply {
  const plan = planFrom(shop.snapshot()), why = checkWall(plan, { piece }, at, shop.balance), work = wallWork(plan, { piece }, at)
  if (why) return no(why)
  if ('code' in work) return no(work)
  shop.earn(work.back - work.price)
  shop.rebuild({ ...shop.structure, edges: work.edges })
  return DONE
}

function order(shop: FakeShop, { lines, cost }: Of<'goods.order'>): Reply {
  const cart = cartOf(shop, lines)
  if (!cart) return no({ code: 'impossible' })
  const { can, total, lines: goods } = cart
  if (can.pay) return no(can.pay)
  if (cost !== total) return no({ code: 'cost.changed', now: total })
  shop.byHand = true
  shop.earn(-total)
  return { ok: true, made: shop.send(goods.map(({ product, units }) => ({ product, units })), shop.nextArrival) }
}

/** Il minimo e il massimo di un prodotto (ME-68): valgono da subito, e non muovono merce. */
function limit(shop: FakeShop, { product, min, max }: Of<'stock.limits'>): Reply {
  const why = whyNotLimits(shop, product, { min, max })
  if (why) return no(why)
  shop.limits.set(product, { min, max })
  return DONE
}

/** L'etichetta cambia subito; i pezzi che c'erano restano, e la merce nuova la porta una persona (ME-47, ME-50). */
function assign(shop: FakeShop, { furniture, shelves, product }: Of<'shelf.assign'>): Reply {
  const piece = shop.byId(furniture)
  if (!piece) return GONE
  const why = whyNotAssign(shop, piece, shelves, product)
  if (why) return no(why)
  for (const shelf of shelves) {
    const { product: held, units } = piece.look.shelves[shelf - 1]
    shop.setShelf({ slot: piece.slot, shelf }, { product: held, units, label: product })
  }
  shop.byHand = true
  return DONE
}
/** Lo stesso motivo spegne la scelta nella pagina e rifiuta il comando. */
export function whyNotAssign(shop: FakeShop, piece: Piece, shelves: readonly number[], product: CatalogId | null): Reason | null {
  const { slot, look } = piece, model = getFurniture(look.model)
  if (!shelves.length || isCheckout(look.model) || shelves.some((shelf) => !look.shelves[shelf - 1])) return { code: 'impossible' }
  if (look.state !== 'ready') return { code: 'notReady', furniture: named(piece) }
  const why = product === null ? null : misfit(model, getGoods(product))
  if (why || !isRack(look.model)) return why
  // il modulo può servire alla merce in viaggio (ME-33)
  const at = Stores.of(shop).relabel(slot, shelves, product).neededAt(shop)
  return at === null ? null : { code: 'shelf.neededAt', at }
}
