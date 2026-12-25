// Chi si muove nel negozio finto: cinque clienti, il proprietario, il camion. Ogni `yield` aspetta. I tempi sono quelli dei capitoli.
import { START_PLAN, STEP, WALK_CELL, getProduct, minutes } from '../../catalog'
import { cellCenter, lot } from '../../shared/basics'
import type { Slot, Time } from '../../shared/basics'
import { ACTION, TRUCK } from '../../shared/frame'
import { OWNER, same, type FakeShop, type Script } from './shop'
import { LISTS, PROFILES } from './stock'

/** Dove chi viene a piedi compare e sparisce (regole.md, 9). */
const STREET = lot(14, 18)

/** Un cliente dopo l'altro, sempre allo stesso posto dei messaggi. */
export function* customer(shop: FakeShop, who: Slot, customers: number): Script {
  yield minutes(5) * (who - 1)
  for (let visit = who - 1; ; visit += customers) {
    const { profile, pace, companions } = PROFILES[visit % PROFILES.length]
    shop.enter(who, { kind: 'customer', look: visit * 7919 + 17, wardrobe: 1, profile, companions }, STREET)
    yield* shopping(shop, who, LISTS[visit % LISTS.length], Math.round((WALK_CELL * 100) / pace))
    shop.leave(who)
    yield minutes(2)
  }
}

function* shopping(shop: FakeShop, who: Slot, list: (typeof LISTS)[number], pace: Time): Script {
  const { goods } = shop.person(who)
  for (const [product, wanted] of list) {
    // il primo ripiano che ne ha; se sono tutti vuoti ci va lo stesso, e lì scopre che manca (CL-59)
    const all = shop.onSale(who).filter((shelf) => shelf.product === product), at = all.find(({ units }) => units > 0) ?? all[0]
    if (!at) continue
    yield* shop.walk(who, at.spot.stand, pace)
    const left = shop.piece(at.slot).look.shelves[at.shelf - 1].units, units = Math.min(wanted, left), what = { furniture: at.slot, shelf: at.shelf, units }
    if (!units) {
      yield shop.show(who, ACTION.miss, minutes(1), at.spot.look, what)
      continue
    }
    yield shop.show(who, ACTION.take, minutes((at.swing ? 1.5 : 1) + (units - 1) * 0.25), at.spot.look, what)   // CL-61
    const got = shop.moveUnits(at, -units, who)
    goods.push(...Array.from({ length: got }, () => product))
    if (got) shop.hold(who, { what: 'units', products: goods.slice(0, 12), fill: 1 })
  }
  if (goods.length) yield* queue(shop, who, pace)
  else shop.feel(who, 'upset')
  yield* shop.walk(who, STREET, pace)
}

/** In fila, una casella alla volta, finché il proprietario non ha finito lo scontrino. */
function* queue(shop: FakeShop, who: Slot, pace: Time): Script {
  shop.joinLine(who)
  while (shop.line.includes(who)) {
    const { stand, look } = shop.lineSpots[Math.min(shop.line.indexOf(who), shop.lineSpots.length - 1)], { cell, doing } = shop.person(who)
    if (!same(cell, stand)) yield* shop.walk(who, stand, pace)
    else {
      // quando tocca a lui il gesto lo fa vedere chi serve; fino ad allora aspetta, un minuto alla volta
      if (doing.end <= shop.now) shop.show(who, ACTION.wait, minutes(1), look, { furniture: shop.checkout })
      yield STEP
    }
  }
}

/** Il proprietario: prima ciò che gli dice il giocatore, poi ciò che ha in mano, poi la cassa; appena può svuota lo scarico. */
export function* owner(shop: FakeShop): Script {
  const { station } = shop, me = shop.person(OWNER), called = (): boolean => shop.order !== null
  for (;;) {
    const client = shop.line.length ? shop.person(shop.line[0]) : null, there = same(me.cell, station.stand)
    if (shop.order) {
      const to = shop.order
      shop.order = null
      shop.serving = false
      // arrivato, resta lì dieci secondi veri; poi torna da sé ai suoi lavori
      if (yield* shop.walk(OWNER, to, WALK_CELL, called)) for (let waited = 0; waited < minutes(10) && !shop.order; waited += STEP) yield STEP
    } else if (me.goods.length) yield* stock(shop, called)
    else if (there && client && same(client.cell, shop.lineSpots[0].stand) && client.doing.action === ACTION.wait) yield* serve(shop, client.who)
    else if (shop.line.length < 2 && shop.dock.some((crate) => crate !== null)) yield* fetchCrate(shop, called)
    else if (!there) {
      shop.serving = true
      if (yield* shop.walk(OWNER, station.stand, WALK_CELL, called)) shop.show(OWNER, ACTION.idle, 0, station.look, { furniture: shop.checkout })
    } else yield STEP
  }
}

/** Uno scontrino: un quarto di minuto a pezzo, poi un minuto per pagare (CL-86). Cominciato, si finisce sempre (PA-33). */
function* serve(shop: FakeShop, client: Slot): Script {
  const units = shop.person(client).goods.length, scanning = minutes(units * 0.25), paying = minutes(1), [{ look }] = shop.lineSpots
  shop.serving = true
  shop.show(OWNER, ACTION.scan, scanning + paying, shop.station.look, { furniture: shop.checkout, units })
  yield shop.show(client, ACTION.wait, scanning, look, { furniture: shop.checkout })
  yield shop.show(client, ACTION.pay, paying, look, { furniture: shop.checkout })
  shop.cash(client)
}

/** Prende il primo collo dello scarico: chi li ha portati ha già scelto ciò che manca. */
function* fetchCrate(shop: FakeShop, called: () => boolean): Script {
  const place = shop.dock.findIndex((crate) => crate !== null), at = START_PLAN.crates[place]
  shop.serving = false
  // i colli sono in due file: a quella a nord si arriva da nord, all'altra da sud
  if (!(yield* shop.walk(OWNER, { ...at, row: at.row + (place < 3 ? -1 : 1) }, WALK_CELL, called))) return
  yield shop.show(OWNER, ACTION.crate, minutes(1), cellCenter(at))
  const crate = shop.dock[place]
  if (!crate) return
  shop.setDock(place, null, OWNER)
  shop.hold(OWNER, { what: 'crate', products: [crate.product], fill: 3 })
  shop.person(OWNER).goods = Array.from({ length: crate.units }, () => crate.product)
}
/** Riempie un ripiano alla volta con il collo che ha in mano. Ciò che alla fine non ci sta sparisce: qui il magazzino è solo da vedere. */
function* stock(shop: FakeShop, called: () => boolean): Script {
  const me = shop.person(OWNER), [product] = me.goods, at = shop.onSale(OWNER).find((shelf) => shelf.product === product && shelf.units < shelf.holds)
  if (!at) {
    me.goods = []
    return shop.hold(OWNER, null)
  }
  if (!(yield* shop.walk(OWNER, at.spot.stand, WALK_CELL, called))) return
  const units = Math.min(me.goods.length, at.holds - shop.piece(at.slot).look.shelves[at.shelf - 1].units)
  const lasts = minutes(Math.ceil((units * getProduct(product).size) / 500) + (at.swing ? 0.5 : 0))              // ME-63
  yield shop.show(OWNER, ACTION.stock, lasts, at.spot.look, { furniture: at.slot, shelf: at.shelf, units })
  shop.moveUnits(at, units, OWNER)
  me.goods = me.goods.slice(units)
  if (!me.goods.length) shop.hold(OWNER, null)
}

/** Un camion ogni due minuti veri: entra in 6 secondi, sta fermo 10, esce in 6 (formati.md, 4). Porta un collo di ogni prodotto finito. */
export function* truck(shop: FakeShop): Script {
  const bay = { x: 70, z: cellCenter(lot(22, 10)).z }, street = { x: bay.x, z: 92 }
  for (yield minutes(20); ; yield minutes(98)) {
    yield shop.drive(minutes(6), street, bay)
    for (const [place, crate] of shop.dock.entries()) {
      const next = shop.ended().find((product) => !shop.dock.some((other) => other?.product === product))
      if (!crate && next) shop.setDock(place, { product: next, units: getProduct(next).crate })
    }
    yield shop.drive(minutes(10), bay, bay)
    yield shop.drive(minutes(6), bay, street)
    shop.leave(TRUCK)
  }
}
