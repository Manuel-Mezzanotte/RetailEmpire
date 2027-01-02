// Avvisi e icone a caso. A ogni passo ciò che non va si riscrive a mano, dal capitolo e nel modo più lento, e deve essere quello che si legge
// (SC-131, SC-132). Poi si guarda la storia: uno stesso problema non ha due avvisi a meno di un'ora (SC-125), e i colli di una consegna tornano.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fits, getFurniture, getGoods, holds, NOT_SOLD_YET, PRODUCTS } from '../../src/catalog'
import { advance, apply, check, readPage, type State } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { keyOf } from '../../src/rules/goods/stay'
import { closeNow, openNow } from '../../src/rules/hours/opening'
import type { Stay } from '../../src/rules/state'
import type { CatalogId, Id } from '../../src/shared/basics'
import type { Notice } from '../../src/shared/notices'
import type { NoticesPage } from '../../src/shared/pages/notices'
import { BusyShop } from './busy'
import { E, put } from './placing'
import { clock, newShop } from './shop'
import { soldBefore, toShelf } from './stock'
import { Viewer } from './viewer'

const GAMES = 20, STEPS = 4_000
/** In più, delle partite che cominciano con due casse e le buste in una sola: nelle altre ci si arriva di rado, e con i tempi di oggi quasi mai. */
const TWO_CHECKOUTS = 2
const HOUR = 60_000
/** Gli arredi che `BusyShop` compra. Sul piazzale ce ne sono altri: non c'entrano mai. */
const DISPLAYS = ['wall-shelf-small', 'fridge-single-door'], RACK = 'storage-rack-small', CHECKOUT = 'checkout-compact', BAGS = 'paper-bags'
const known = ({ furniture }: State) => furniture.filter(({ model }) => [...DISPLAYS, RACK, CHECKOUT].includes(model))
const ready = (state: State) => known(state).filter((piece) => piece.state === 'ready')
const displays = (state: State) => ready(state).filter(({ model }) => DISPLAYS.includes(model))
const crates = (product: CatalogId, units: number): number => Math.ceil(units / getGoods(product).crate)

/** I prodotti di un cartellino di cui in sala non c'è un pezzo, in ordine di ripiano. */
function empty(state: State): CatalogId[] {
  const shelves = displays(state).flatMap((piece) => piece.shelves)
  return [...new Set(shelves.flatMap(({ label }) => (label !== null && !shelves.some(({ product, units }) => product === label && units > 0) ? [label] : [])))]
}
/** Quelli finiti: in sala ce n'è già stato, cioè se n'è venduto uno, o un cliente ne ha in mano. */
const finished = (state: State): CatalogId[] => empty(state).filter((product) =>
  state.history.goods.some((one) => one.product === product && one.sold > 0) || state.people.some(({ kind, goods }) => kind === 'customer' && goods.some((one) => one.product === product)))
/** Se al proprietario resta da riempire un ripiano con quel cartellino (ME-54); per le buste, solo quello di quella cassa. */
function isStocking({ tasks, furniture }: State, product: CatalogId, checkout: Id | null): boolean {
  // un collo già in viaggio verso uno di quei ripiani, anche per un lavoro che aspetta (ME-58)
  if (tasks.some(({ trips }) => trips.some((trip) => trip.product === product && trip.put.some(({ place }) => place.at === 'onShelf' && (checkout === null || place.furniture === checkout))))) return true
  // se no solo il lavoro in corso: di uno che aspetta non si occupa ancora nessuno (PA-129)
  return tasks.slice(0, 1).some(({ work, toFill }) => (work.kind !== 'restockProduct' || work.product === product) && furniture.some(({ id, shelves }) => (checkout === null || id === checkout)
    && shelves.some(({ label }, index) => label === product && toFill?.some((place) => keyOf(place) === keyOf({ at: 'onShelf', furniture: id, shelf: index + 1 })))))
}
/** «Rifornisci» se il gioco ne ha uno da qualche parte che non è un ripiano in sala, e se ci sta già andando lui lo dice; se no la prima consegna che lo porta, o il camion. */
function remedy(state: State, product: CatalogId, checkout: Id | null = null): object {
  const { dock, deliveries, people, furniture } = state, inBack = furniture.some(({ model, shelves }) => model === RACK && shelves.some((shelf) => shelf.product === product))
  if (inBack || dock.some((spot) => spot?.product === product) || people.some(({ kind, goods }) => kind === 'owner' && goods.some((stack) => stack.product === product))) {
    return { then: isStocking(state, product, checkout) ? 'coming' : 'restock' }
  }
  const times = deliveries.filter(({ goods }) => goods.some((stack) => stack.product === product)).map(({ arrives }) => arrives), first = Math.min(...times)
  return times.length === 0 ? { then: 'order' } : first <= state.now ? { then: 'aboard' } : { then: 'arrives', at: first }
}
/** Quanti pezzi qualcuno sta andando a prendere da un posto (ME-06), e quanti ne porterà lì, o ne ha in mano che da lì sono partiti (ME-07). */
function promised({ tasks, people }: State, where: Stay): { going: number; coming: number; product: CatalogId | null } {
  const is = (place: Stay | null): boolean => place !== null && keyOf(place) === keyOf(where), sum = (parts: readonly { units: number }[]): number => parts.reduce((all, { units }) => all + units, 0)
  const trips = tasks.flatMap(({ trips: its }) => its), inHand = people.flatMap(({ kind, goods }) => (kind === 'owner' ? goods : [])).filter(({ home }) => is(home))
  const put = trips.flatMap(({ put }) => put).filter(({ place }) => is(place))
  return {
    going: sum(trips.flatMap(({ take }) => take).filter(({ place }) => is(place))), coming: Math.max(sum(inHand), sum(put)),
    product: inHand[0]?.product ?? trips.find((trip) => trip.put.some(({ place }) => is(place)))?.product ?? null,
  }
}
/**
 * I colli allo scarico, dal primo posto: un pezzo alla volta nei moduli, come li sceglie ME-40. Quelli che non entrano per intero restano
 * fuori. Un posto promesso è già pieno, e i pezzi che qualcuno viene a prendere non ci sono più.
 */
function stuck(state: State): number {
  const rack = getFurniture(RACK), modules = ready(state).filter(({ model }) => model === RACK).flatMap(({ id, shelves }) => shelves.map(({ label, product, units }, index) => {
    const { coming, product: theirs } = promised(state, { at: 'inStockroom', furniture: id, shelf: index + 1 })
    return { label, product: product ?? theirs, units: units + coming }
  }))
  const enter = (product: CatalogId): boolean => {
    const open = modules.filter((one) => (one.product === null || one.product === product) && one.units < holds(rack, getGoods(product)))
    const spot = open.find(({ label }) => label === product) ?? open.find((one) => one.label === null && one.product === product) ?? open.find((one) => one.label === null && one.product === null)
    if (!spot) return false
    spot.product = product
    spot.units++
    return true
  }
  return state.dock.filter((spot, crate) => {
    if (!spot || modules.length === 0 || !fits(rack, getGoods(spot.product))) return false
    let left = 0
    for (let unit = promised(state, { at: 'atDock', crate }).going; unit < spot.units; unit++) if (!enter(spot.product)) left++
    return left > 0
  }).length
}
/** Le consegne arrivate che non sono ancora scese tutte. */
const aboard = ({ deliveries, now }: State) => deliveries.filter(({ arrives }) => arrives <= now)
const cratesIn = (loads: State['deliveries']): number => loads.reduce((all, { goods }) => all + goods.reduce((sum, { product, units }) => sum + crates(product, units), 0), 0)

/** Finché da qualche parte una busta c'è, un collo si ordina come tutto il resto: se adesso non si potrebbe, l'avviso dice che cosa manca, prima il posto e poi i soldi (ME-113, SC-131). */
function orderBags(state: State): object {
  const reply = apply(structuredClone(state), { do: 'goods.order', lines: [{ product: BAGS, crates: 1 }], cost: 700 })
  if (reply.ok) return { then: 'order' }
  return reply.why.code === 'order.noRoom' ? { then: 'makeRoom' } : reply.why.code === 'money.short' ? { then: 'tooPoor', missing: 700 - state.money.balance } : assert.fail(reply.why.code)
}

const lineAt = (state: State, till: Id) => state.lines.find(({ checkout }) => checkout === till)?.people ?? []
/** Una cassa con le buste e qualcuno che aspetta, se nessuno ci sta servendo né ci sta andando: chi sta già pagando non aspetta (PA-65, CL-160). */
const isLeft = (state: State, { id, shelves }: State['furniture'][number]): boolean => shelves[0].units > 0
  && lineAt(state, id).some(({ who }) => !state.people.some(({ gesture }) => gesture?.kind === 'scan' && gesture.customer === who)) && !state.tasks.slice(0, 1).some(({ work }) => work.kind === 'serve' && work.station === id)

type Trouble = readonly [code: Notice['code'], about: Notice['about'], data: object]
function troubles(state: State): Trouble[] {
  const named = ({ id, model, number }: State['furniture'][number]) => ({ id, model, number }), shown = displays(state), full = stuck(state), held = cratesIn(aboard(state))
  const tills = ready(state).filter(({ model }) => model === CHECKOUT), closed = state.shop.state !== 'open' && tills.every(({ shelves }) => shelves[0].units === 0)
  /** Senza buste: chi aspetta lì, se c'è; se no il negozio, che senza una busta non apre. */
  const stops = ({ id, shelves }: State['furniture'][number]): object => {
    const waiting = shelves[0].units > 0 ? 0 : state.lines.find(({ checkout }) => checkout === id)?.people.length ?? 0
    return waiting > 0 ? { stops: 'customers', waiting } : closed ? { stops: 'opening' } : {}
  }
  /** Dove servire intanto, se qui le buste sono finite: alla cassa che ne ha di più, se nessuno serve già a una che ne ha. */
  const stocked = tills.filter(({ shelves }) => shelves[0].units > 0).sort((a, b) => b.shelves[0].units - a.shelves[0].units || a.id - b.id), served = state.tasks.slice(0, 1).some(({ work }) => work.kind === 'serve' && stocked.some(({ id }) => id === work.station))
  const bagsFor = (piece: State['furniture'][number]): object => {
    const found = remedy(state, BAGS, piece.id), how = Object(found).then === 'order' && stocked.length > 0 ? orderBags(state) : found
    return 'then' in found && found.then === 'order' && piece.shelves[0].units === 0 && state.shop.state !== 'closed' && stocked.length > 0 && !served ? { then: 'serve', other: named(stocked[0]) } : { ...how, ...stops(piece) }
  }
  return [
    ...tills.filter(({ shelves }) => shelves[0].units <= 50).map((piece): Trouble => ['checkout.bags', piece.id, { furniture: named(piece), units: piece.shelves[0].units, ...bagsFor(piece) }]),
    ...(state.shop.started && shown.every(({ shelves }) => shelves.every(({ units }) => units === 0)) && (shown.length > 0 || state.shop.state === 'open') && empty(state).every((product) => ['restock', 'order'].includes(String(Object(remedy(state, product)).then))) ? [['shop.nothingToSell', null, {}] as const] : []),
    ...tills.filter((piece) => isLeft(state, piece)).map((piece): Trouble => ['checkout.unserved', piece.id, { furniture: named(piece), waiting: lineAt(state, piece.id).length }]),
    ...missing(state).map((product): Trouble => ['product.missing', product, remedy(state, product)]),
    ...(full > 0 ? [['stockroom.full', null, { crates: full }] as const] : []),
    ...(held > 0 ? [['truck.holding', null, { crates: held }] as const] : []),
    ...known(state).filter((piece) => piece.state === 'parcel').map((piece): Trouble => ['parcel.arrived', piece.id, { furniture: named(piece) }]),
  ]
}
/** Dei finiti, quelli di cui c'è l'avviso: di ciò che non si può più ordinare non manca niente, il ripiano aspetta un altro prodotto (decisione 83). */
const missing = (state: State): CatalogId[] => finished(state).filter((product) => !NOT_SOLD_YET.includes(product) || Object(remedy(state, product)).then !== 'order')
/** Le icone: la scatola vuota con il primo ripiano finito, o sulla cassa senza buste; la chiave su ogni pacco; e la cassa con chi aspetta e nessuno che serve. */
function icons(state: State): [Id, string, number | undefined][] {
  const gone = finished(state)
  return known(state).flatMap((piece): [Id, string, number | undefined][] => {
    const { id, model, state: stage, shelves } = piece
    if (stage === 'parcel') return [[id, 'build', undefined]]
    if (stage !== 'ready' || model === RACK) return []
    if (model === CHECKOUT && isLeft(state, piece)) return [[id, 'unserved', undefined]]
    const empty = model === CHECKOUT ? (shelves[0].units === 0 ? 0 : -1) : shelves.findIndex(({ label }) => label !== null && gone.includes(label))
    return empty < 0 ? [] : [[id, 'empty', empty + 1]]
  })
}

const EVENTS: readonly Notice['code'][] = ['day.closed', 'delivery.arrived', 'furniture.ready', 'customers.foundNothing']
const byName = (a: readonly unknown[], b: readonly unknown[]): number => (`${a[0]} ${a[1]}` < `${b[0]} ${b[1]}` ? -1 : 1)
const list = (state: State, show?: string): readonly Notice[] => (readPage(state, { page: 'notices', show }) as NoticesPage).notices

test('a caso: gli avvisi aperti sono ciò che non va, le icone cambiano nello stesso istante, e la storia di ognuno torna', (context) => {
  const seen: Record<string, number> = {}, count = (what: string, times = 1): void => { seen[what] = (seen[what] ?? 0) + times }
  for (let seed = 1; seed <= GAMES + TWO_CHECKOUTS; seed++) {
    const state = newShop({ seed }), busy = new BusyShop(state, seed)
    if (seed > GAMES) {
      const [, full] = [put(state, [CHECKOUT, 9, 9, E]), put(state, [CHECKOUT, 9, 4, E])]
      toShelf(state, full, 1, BAGS, 100)
      busy.leaveBags = busy.noMoreBags = true
    }
    applyDev(state, { do: 'dev.money', more: 5_000_000 })
    // un prodotto su due si è già venduto, l'altro in sala non è mai arrivato
    soldBefore(state, ...PRODUCTS.filter(({ phase }) => phase === 1).map(({ id }) => id).filter((_, index) => index % 2 === 0))
    advance(state, (20 * 60 + 30) * 1_000)
    const viewer = new Viewer(state)
    for (let step = 1; step <= STEPS; step++) {
      const where = `seme ${seed}, passo ${step}, ${clock(state.now)}`
      // il negozio apre e chiude, anche senza una cassa: qui conta solo che lo sia
      if (step % 1_200 === 0) (state.shop.state === 'open' ? closeNow : openNow)(state)
      advance(state, state.now + 100)
      // al minuto è tutto rifatto: codice, cosa e frase
      if (state.now % 1_000 === 0) {
        const open = list(state).filter(({ code }) => !EVENTS.includes(code)).map(({ code, about, data }) => [code, about, data] as const)
        assert.deepEqual(open.toSorted(byName), troubles(state).toSorted(byName), where)
        for (const [code, , data] of open) { count(code); if (data.then === 'coming') count(`${code}, ci sta già andando`); if (data.then === 'aboard') count('ancora sul camion'); if (data.then === 'serve') count('servi all’altra') }
        if (state.dock.some((_, crate) => promised(state, { at: 'atDock', crate }).going > 0)) count('colli promessi')
      }
      busy.act()
      viewer.next()
      // fra un minuto e l'altro ciò che ha un'icona è già giusto, sull'arredo e nella campana (SC-132)
      const shown = icons(state)
      assert.deepEqual(known(state).map(({ id }) => [id, viewer.iconOf(id)]).filter(([, icon]) => icon !== null).map(([id, icon]) => [id, ...(icon as [string, number | undefined])]), shown, where)
      const about = (code: Notice['code']) => list(state).filter((one) => one.code === code).map((one) => String(one.about)).sort()
      assert.deepEqual([about('product.missing'), about('parcel.arrived')], [missing(state).sort(), known(state).filter((piece) => piece.state === 'parcel').map(({ id }) => String(id)).sort()], where)
      count('icone', shown.length)
      if (step % 100 === 0) { assert.deepEqual(check(state), [], where); viewer.same() }
    }

    const all = list(state, 'week').toSorted((a, b) => a.id - b.id), last = new Map<string, Notice>()
    for (const notice of all.filter(({ code }) => !EVENTS.includes(code))) {
      const { code, about, since, until } = notice, before = last.get(`${code} ${about}`), says = `seme ${seed}: ${code} ${about}, da ${clock(since)}`
      // `until` di quello prima c'è di sicuro: se no sarebbero due aperti insieme
      if (before) { assert.ok(before.until !== null && since - before.until > HOUR, `${says}, dopo uno finito alle ${clock(before.until ?? 0)}`); count('tornati dopo un’ora') }
      assert.ok(until === null || until >= since, says)
      last.set(`${code} ${about}`, notice)
    }
    // i colli dell'ultima consegna di ogni giorno: in magazzino, allo scarico, o ancora sul camion
    for (const { data, since } of all.filter(({ code }) => code === 'delivery.arrived')) {
      const held = aboard(state).filter(({ arrives }) => arrives === since)
      const { crates: arrived, stockroom, dock } = data as { crates: number; stockroom: number; dock: number }
      assert.equal(arrived, stockroom + dock + cratesIn(held), `seme ${seed}, i colli arrivati alle ${clock(since)}`)
      count('giorni con una consegna')
      count('colli in magazzino', stockroom)
      count('colli allo scarico', dock)
    }
    count('arredi montati', all.filter(({ code }) => code === 'furniture.ready').length)
  }
  context.diagnostic(JSON.stringify(seen))
  for (const what of ['servi all’altra', 'checkout.unserved', 'checkout.bags', 'shop.nothingToSell', 'product.missing', 'stockroom.full', 'truck.holding', 'parcel.arrived', 'icone', 'tornati dopo un’ora', 'colli in magazzino', 'colli allo scarico', 'arredi montati',
    'product.missing, ci sta già andando', 'checkout.bags, ci sta già andando', 'colli promessi', 'ancora sul camion']) {
    assert.ok(seen[what] > 10, `«${what}» è successo troppo poco: ${JSON.stringify(seen)}`)
  }
})
