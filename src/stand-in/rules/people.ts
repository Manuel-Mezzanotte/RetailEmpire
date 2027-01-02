// Chi si muove nel negozio finto: cinque clienti, il proprietario, il camion. Ogni `yield` aspetta. I tempi sono quelli dei capitoli.
import { STEP, TRUCK_STAY, TRUCK_WAY, WALK_CELL, getGoods, minutes } from '../../catalog'
import { lot } from '../../shared/basics'
import type { Slot, Time } from '../../shared/basics'
import { ACTION, TRUCK } from '../../shared/frame'
import type { Goods } from '../../shared/pages'
import { isInHours } from './hours'
import { isInside } from './plan'
import { OWNER, same, type FakeShop, type Script } from './shop'
import { next } from './task-list'
import { handsOf, settle, think, took, visitOf, waitInLine, whyNothing, type FakeVisit } from './visit'
import { doJob, emptiest, firstTrip, ownIdea, type Job } from './work'

/** Dove chi viene a piedi compare e sparisce (regole.md, 9). */
const STREET = lot(14, 18)

/** Un cliente dopo l'altro, sempre allo stesso posto dei messaggi. */
export function* customer(shop: FakeShop, who: Slot, customers: number): Script {
  yield minutes(5) * (who - 1)
  for (let visit = who - 1; ; visit += customers) {
    while (!shop.isOpen) yield minutes(1)
    const { look, visit: its } = visitOf(shop.game.seed, visit)
    shop.enter(who, look, STREET, its)
    yield* shopping(shop, who, its, Math.round((WALK_CELL * 100) / its.pace))
    shop.leave(who)
    yield minutes(2)
  }
}

function* shopping(shop: FakeShop, who: Slot, visit: FakeVisit, pace: Time): Script {
  const { goods } = shop.person(who), { carrier } = visit
  // il carrello lo prende fuori, il cestino appena dentro (CL-65)
  if (carrier === 'cart') shop.hold(who, handsOf(visit))
  for (const { product, units: wanted } of visit.list) {
    // si sta chiudendo: chi ha già preso qualcosa va a pagare, gli altri escono (PA-69, PA-70)
    if (!shop.isOpen) break
    // il primo ripiano che ne ha; se sono tutti vuoti ci va lo stesso, e lì scopre che manca (CL-59)
    const all = shop.onSale(who).filter((shelf) => shelf.product === product), at = all.find(({ units }) => units > 0) ?? all[0]
    const lacks = (): void => {
      settle(visit, product, 'missing')
      think(shop, visit, { is: 'notFound', product }, at ? { furniture: shop.piece(at.slot).look.id } : { page: { page: 'product', of: product } })
    }
    if (!at) {
      lacks()
      continue
    }
    if (visit.doing.is === 'coming') {
      yield* shop.walk(who, at.spot.stand, pace, () => isInside(shop.person(who).cell))
      if (carrier === 'basket') shop.hold(who, handsOf(visit))
    }
    visit.doing = { is: 'seeking', product }
    if (!(yield* shop.walk(who, at.spot.stand, pace))) continue
    // intanto l'arredo può essere stato venduto, spostato o assegnato a un altro prodotto
    const there = shop.recheck(at, who)
    if (there?.product !== product) continue
    const units = Math.min(wanted, there.units), what = { furniture: at.slot, shelf: at.shelf, units }
    if (!units) {
      yield shop.show(who, ACTION.miss, minutes(1), at.spot.look, what)
      lacks()
      continue
    }
    yield shop.show(who, ACTION.take, minutes((at.swing ? 3 : 1.5) + (units - 1) * 0.25), at.spot.look, what)   // CL-61
    const got = shop.recheck(at, who) ? shop.moveUnits(at, product, -units, who) : 0
    goods.push(...Array.from({ length: got }, () => product))
    if (!got) continue
    settle(visit, product, 'taken', got)
    took(shop, visit, product)
    shop.hold(who, handsOf(visit))
  }
  if (goods.length) yield* queue(shop, who, visit, pace)
  else {
    visit.doing = { is: 'leaving', why: whyNothing(visit) }
    if (carrier !== 'hand') shop.hold(who, null)
    shop.feel(who, 'upset')
  }
  yield* shop.walk(who, STREET, pace)
}

/** In fila, una casella alla volta, finché il proprietario non ha finito lo scontrino. */
function* queue(shop: FakeShop, who: Slot, visit: FakeVisit, pace: Time): Script {
  if (visit.list.every(({ went }) => went === 'taken')) think(shop, visit, { is: 'foundAll' })
  visit.doing = { is: 'toCheckout', full: false }
  shop.joinLine(who)
  while (shop.line.includes(who)) {
    const { stand, look } = shop.lineSpots[Math.min(shop.line.indexOf(who), shop.lineSpots.length - 1)], { cell, doing } = shop.person(who)
    if (!same(cell, stand) && (yield* shop.walk(who, stand, pace))) continue
    if (visit.doing.is === 'toCheckout') visit.doing = { is: 'inLine', minutes: 0 }
    if (visit.doing.is === 'inLine') waitInLine(shop, who, visit)
    // quando tocca a lui il gesto lo fa vedere chi serve; fino ad allora aspetta, un minuto alla volta
    if (doing.end <= shop.now) shop.show(who, ACTION.wait, minutes(1), look, { furniture: shop.checkout })
    yield STEP
  }
}

/** L'orario: apre all'inizio di ogni fascia e comincia a chiudere alla fine (PA-61). Uno appena cambiato può far chiudere, ma non apre a sorpresa (PA-66). */
export function* keeper(shop: FakeShop): Script {
  for (let { week } = shop, before = isInHours(week, shop.now); ; ) {
    yield minutes(1)
    const now = isInHours(shop.week, shop.now)
    if (now !== before && (!now || shop.week === week)) shop.setOpen(now)
    before = now
    week = shop.week
  }
}

/** Il proprietario. Chi non trova niente da fare riguarda fra un attimo. */
export function* owner(shop: FakeShop): Script {
  for (;;) {
    const since = shop.now
    yield* oneThing(shop)
    if (shop.now === since) yield STEP
  }
}
/** Prima ciò che gli chiede il giocatore; poi chi aspetta alla cassa, ma solo nelle regole finte (PA-34); poi, finché il negozio va da sé, lo scarico. */
function* oneThing(shop: FakeShop): Script {
  if (shop.asked) return yield* work(shop, shop.asked)
  const me = shop.person(OWNER), { station, line, byHand } = shop, client = line.length ? shop.person(line[0]) : null, isThere = same(me.cell, station.stand)
  const isWaiting = client !== null && same(client.cell, shop.lineSpots[0].stand) && client.doing.action === ACTION.wait
  if (isThere && isWaiting && shop.bags > 0 && (byHand || !me.goods.length)) return yield* serve(shop, client.who)
  const idea = byHand ? null : ownIdea(shop)
  if (idea) return yield* work(shop, idea, 1)
  if (isThere || (byHand && !client)) return
  if (yield* shop.walk(OWNER, station.stand, WALK_CELL, () => shop.asked !== null)) shop.show(OWNER, ACTION.idle, 0, station.look, { furniture: shop.checkout })
}
function* work(shop: FakeShop, job: Job, trips = Infinity): Script {
  const me = shop.person(OWNER)
  Object.assign(shop, { asked: null, job, trip: firstTrip(shop, job), away: true })
  yield* doJob(shop, job, trips)
  // un altro lavoro gli è passato davanti (PA-128)
  if (shop.asked) return
  Object.assign(shop, { job: null, trip: null })
  // un gesto lasciato a metà smette subito
  if (me.doing.end > shop.now) shop.show(OWNER, ACTION.idle, 0, me.doing.to)
  // dove lo manda un clic resta dieci secondi veri, poi torna da sé alla cassa
  if (job.kind === 'go') for (let left = minutes(10); left > 0 && !shop.asked; left -= STEP) yield STEP
  shop.away = false
  if (job === shop.list.at(0)?.job) next(shop)
}

/** Uno scontrino: un quarto di minuto a pezzo, poi un minuto per pagare (CL-86). Cominciato, si finisce sempre (PA-33). */
function* serve(shop: FakeShop, client: Slot): Script {
  const units = shop.person(client).goods.length, scanning = minutes(units * 0.25), paying = minutes(1), [{ look }] = shop.lineSpots
  shop.pays(client)
  shop.show(OWNER, ACTION.scan, scanning + paying, shop.station.look, { furniture: shop.checkout, units })
  yield shop.show(client, ACTION.wait, scanning, look, { furniture: shop.checkout })
  yield shop.show(client, ACTION.pay, paying, look, { furniture: shop.checkout })
  shop.cash(client)
}

/** Quanto ci mette il camion a entrare. Da sé scarica la prima volta dopo ventisei minuti, poi ogni due ore: parte prima, di quanto gli serve. */
const COMES = TRUCK_WAY.comes.reduce((sum, { lasts }) => sum + lasts, 0), FIRST = minutes(26), EVERY = minutes(120)
/** Il camion: porta gli ordini all'ora scritta. Finché il negozio va da sé viene anche ogni due minuti veri, con ciò che è finito. */
export function* truck(shop: FakeShop): Script {
  for (let own = shop.now + FIRST; ;) {
    const there = shop.now + COMES, isOwn = !shop.byHand && !shop.skip && own <= there, soon = shop.deliveries.filter(({ arrives }) => arrives <= there)
    if (!isOwn && !soon.length) {
      yield STEP
      continue
    }
    const gifts = isOwn ? giftsFor(shop) : []
    if (isOwn) own += EVERY
    // una copia: scaricando, `gifts` si svuota, e il camion dice che cosa ha portato finché resta lì
    shop.cargo = [...soon, ...(gifts.length ? [{ order: 0, arrives: there, goods: [...gifts], waits: false }] : [])]
    shop.load(shop.cargo)
    yield* meanwhile(shop, shop.drive(TRUCK_WAY.comes))
    shop.park()
    if (gifts.length) {
      shop.setDock(shop.dock.map((crate) => crate ?? gifts.shift() ?? null))
      shop.load(shop.deliveries.filter(({ waits }) => waits))
    }
    // ciò che non trova posto resta a bordo, e il camion aspetta (ME-35)
    do yield* meanwhile(shop, TRUCK_STAY)
    while (shop.deliveries.some(({ waits }) => waits))
    yield* meanwhile(shop, shop.drive(TRUCK_WAY.goes))
    shop.cargo = null
    shop.leave(TRUCK)
  }
}
/** Aspetta, e intanto fa scendere ciò che è arrivato: la consegna è puntuale anche se il camion sta ancora girando (ME-34). */
function* meanwhile(shop: FakeShop, lasts: Time): Script {
  for (let left = lasts; ; left -= STEP) {
    if (shop.deliveries.some(({ arrives }) => arrives <= shop.now)) shop.unload()
    if (left <= 0) return
    yield STEP
  }
}
/** Un collo di ogni prodotto finito, se allo scarico c'è posto; se non è finito niente, uno di quello che sta finendo. */
function giftsFor(shop: FakeShop): Goods[] {
  const isHere = (product: string): boolean => shop.dock.some((crate) => crate?.product === product), ended = shop.ended().filter((product) => !isHere(product))
  const least = emptiest(shop.onSale(OWNER).filter(({ label, units, holds }) => label !== null && units < holds && !isHere(label)))?.label
  return (ended.length || !least ? ended : [least]).slice(0, shop.dock.filter((crate) => !crate).length).map((product) => ({ product, units: getGoods(product).crate }))
}
