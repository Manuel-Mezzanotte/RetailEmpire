// Merce che va e viene a caso, sempre uguale per lo stesso seme: cartellini che cambiano, consegne che arrivano, clienti che comprano, arredi
// che si spostano e si vendono mentre il proprietario lavora. Non si rifà ciò che fanno le regole: si guarda se vale ciò che dice il
// capitolo 3, con i numeri copiati a mano (by-hand.ts), a ogni viaggio, a ogni gesto e alla fine di ogni lavoro.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advance, apply, check, fingerprint, pack, unpack } from '../../src/rules'
import { applyDev } from '../../src/rules/commands/dev'
import { moveUnits } from '../../src/rules/goods/move'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import { getById, type FurnitureState, type Gesture, type Part, type Trip } from '../../src/rules/state'
import { whyNotWork } from '../../src/rules/tasks/jobs'
import { checkTrips } from '../../src/rules/tasks/tasks'
import { setWake } from '../../src/rules/time/wakes'
import { cellNumber, lot, type CatalogId, type Facing, type Id } from '../../src/shared/basics'
import type { Command, OwnerWork } from '../../src/shared/commands'
import { MODELS, PRODUCTS, fitsIn } from './by-hand'
import { assign, work } from './errands'
import { E, S, W, put } from './placing'
import { payAll } from './sales'
import { at, clock, go, newShop } from './shop'
import { onTheWay } from './stock'

const GAMES = 30, MOVES = 120, NEVER = 1_000_000_000
/** Pochi prodotti, così capita spesso che due posti ne abbiano uno uguale. */
const goods = ['rice', 'vinegar', 'salt', 'fresh-milk', 'yogurt', 'butter', 'paper-bags']
const START = [
  ['wall-shelf-small', 2, 2, S], ['wall-shelf-large', 4, 2, S], ['fridge-double-door', 7, 2, S], ['fridge-single-door', 10, 2, S], ['gondola-small', 4, 6, S], ['checkout-compact', 9, 9, E],
  ['checkout-compact', 9, 7, W], ['storage-rack-small', 15, 2, S], ['storage-rack-small', 16, 2, S], ['cold-storage-rack', 18, 2, S],
] as const
const inRoom = ({ model }: FurnitureState, room: 'S' | 'R'): boolean => MODELS[model]?.room === room
const sum = (parts: readonly { readonly units: number }[]): number => parts.reduce((all, { units }) => all + units, 0)

/** Un ripiano in sala, com'è adesso. */
interface Seen { readonly id: Id; readonly shelf: number; readonly label: CatalogId | null; readonly held: CatalogId | null; readonly units: number; readonly most: number }
const isOld = ({ label, held }: Seen): boolean => held !== null && held !== label
const isAt = ({ id, shelf }: Pick<Seen, 'id' | 'shelf'>, { place }: Part): boolean => place.at === 'onShelf' && place.furniture === id && place.shelf === shelf

class Afternoon {
  state = newShop()
  readonly tally: Record<string, number> = {}
  private dice: number
  private readonly customer: Id
  private what = ''
  /** I ripiani che restano a un rifornimento, con quanto erano pieni quando è nato (ME-54, ME-57). */
  private left: { readonly id: Id; readonly shelf: number; readonly share: number }[] = []
  /** Ciò che si è già guardato: un viaggio e un gesto si guardano una volta sola, appena cominciano. */
  private trip: Trip | null = null
  private gesture: Gesture | null = null

  constructor(readonly seed: number) {
    this.dice = seed
    applyDev(this.state, { do: 'dev.money', more: 100_000_000 })
    for (const piece of START) put(this.state, piece)
    const customer = enter(this.state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(at(6, 9)), facing: S })
    this.customer = customer.id
    this.standStill()
    for (let shelf = 0; shelf < 14; shelf++) this.label()
  }
  private readonly upTo = (n: number): number => { this.dice = (Math.imul(this.dice, 1_103_515_245) + 12_345) >>> 0; return Math.floor((this.dice / 4_294_967_296) * n) }
  private one<T>(list: readonly T[]): T { return list[this.upTo(list.length)] }
  private readonly count = (what: string): void => { this.tally[what] = (this.tally[what] ?? 0) + 1 }
  private where(): string { return `seme ${this.seed}, ${clock(this.state.now)}: ${this.what}` }

  play(): void {
    for (let move = 0; move < MOVES; move++) {
      const turn = this.upTo(100)
      if (turn < 30) this.restock()
      else if (turn < 38) this.takeBack()
      else if (turn < 53) this.label()
      else if (turn < 68) this.deliver()
      else if (turn < 80) this.sell()
      else if (turn < 86) this.rearrange()
      else if (turn < 90) apply(this.state, turn % 2 ? { do: 'owner.stop' } : go(2 + this.upTo(12), 4 + this.upTo(8)))
      else if (turn < 93) this.reopen()
      this.standStill()
      assert.deepEqual(check(this.state), [], this.where())
      this.look()
      this.wait(this.upTo(2) === 0 ? 45 : this.upTo(8))
    }
  }
  /** Il cliente resta dov'è: se un arredo lo ha spostato, dopo non ha niente da fare. */
  private standStill(): void {
    const customer = getById(this.state.people, this.customer, 'il cliente')
    if (customer.wake === null) setWake(this.state, 'person', customer, this.state.now + NEVER)
  }
  /** Passano dei minuti. Se il lavoro finisce da solo, si guarda se è finito davvero. */
  private wait(minutes: number): void {
    for (let tenth = 0; tenth < minutes * 10; tenth++) {
      const doing = this.state.tasks.at(0)?.work
      advance(this.state, this.state.now + 100)
      this.look()
      if (doing && this.state.tasks.length === 0) return doing.kind === 'takeBack' ? this.emptied(doing) : this.filled(doing)
    }
  }

  // ------------------------------------------------------------ ciò che succede

  /** Quasi sempre un arredo, o un prodotto, per cui nel retro c'è qualcosa. */
  private restock(): void {
    const { upTo } = this, all = this.shelves(), able = all.filter(({ label }) => this.inBack(label) > 0), { id, label } = this.one(able.length > 0 && upTo(10) > 0 ? able : all)
    const its = all.filter((one) => one.id === id).map(({ shelf }) => shelf), some = its.filter(() => upTo(2) === 0)
    this.ask(upTo(3) === 0 ? { kind: 'restockProduct', product: label ?? this.one(goods) } : { kind: 'restock', furniture: id, shelves: some.length > 0 ? some : its }, 'rifornisce')
  }
  /** Di solito da un arredo che ha qualcosa. */
  private takeBack(): void {
    const { upTo } = this, all = this.state.furniture.filter((one) => inRoom(one, 'S')), full = all.filter(({ model, shelves }) => model !== 'checkout-compact' && sum(shelves) > 0)
    const { id, shelves } = this.one(full.length > 0 && upTo(8) > 0 ? full : all), numbers = shelves.map((_, index) => index + 1)
    this.ask({ kind: 'takeBack', furniture: id, shelves: upTo(3) > 0 ? numbers : numbers.filter(() => upTo(2) === 0) }, 'riporta')
  }
  private ask(its: OwnerWork, name: string): void {
    const { state } = this, busy = state.tasks.length > 0
    if (busy && this.upTo(3) > 0) return                             // di solito lo si lascia finire
    this.what = JSON.stringify(its)
    // qui un lavoro per volta: la lista è nel quaderno, giocata due volte (by-hand-work.ts)
    if (busy && whyNotWork(state, ownerOf(state), its) === null) apply(state, { do: 'owner.stop' })
    const open = this.chosen(its).filter((one) => one.label !== null && (isOld(one) || one.units < one.most)).map(({ id, shelf, units, most }) => ({ id, shelf, share: units / most }))
    const reply = apply(state, work(its))
    this.count(reply.ok ? name : reply.why.code)
    if (!reply.ok) return
    this.left = its.kind === 'takeBack' ? [] : open
    if (busy) this.count('cambia lavoro')
  }
  /** Spesso un prodotto che nel retro c'è già. */
  private label(): void {
    const { id, model, shelves } = this.one(this.state.furniture.filter(({ model: one }) => MODELS[one] && one !== 'checkout-compact'))
    const shelf = 1 + this.upTo(shelves.length), able = goods.filter((product) => fitsIn(model, product) > 0), here = able.filter((product) => this.inBack(product) > 0)
    const product = this.upTo(MODELS[model].room === 'S' ? 10 : 2) === 0 ? null : this.one(here.length > 0 && this.upTo(3) > 0 ? here : able)
    this.tell(assign(id, [shelf], product), `${model} ${id}, ripiano ${shelf}: ${product}`, 'cartellino')
  }
  private tell(command: Command, what: string, name: string): boolean {
    this.what = what
    const reply = apply(this.state, command)
    this.count(reply.ok ? name : reply.why.code)
    return reply.ok
  }
  private deliver(): void {
    if (this.state.deliveries.length > 1) return
    const labels = this.shelves().flatMap(({ label }) => (label === null ? [] : [label])), product = this.upTo(3) > 0 ? this.one(labels) : this.one(goods)
    onTheWay(this.state, 33 + this.upTo(10), [[product, (1 + this.upTo(3)) * PRODUCTS[product].crate]])
    this.count('consegna')
  }
  /** Un cliente compra, anche dal ripiano che il proprietario sta riempiendo o svuotando (ME-51, ME-64). */
  private sell(): void {
    const full = this.shelves().filter(({ held }) => held !== null)
    if (full.length === 0) return
    const { id, shelf, held, units } = this.one(full), some = this.upTo(2) === 0 ? units : 1 + this.upTo(units), hands = { at: 'withCustomer', person: this.customer } as const
    this.what = `compra ${some} ${held} da ${id}, ripiano ${shelf}`
    moveUnits(this.state, { product: held!, units: some, from: { at: 'onShelf', furniture: id, shelf }, to: hands })
    payAll(this.state, getById(this.state.people, this.customer, 'il cliente'))
    checkTrips(this.state)
    this.count('vende')
  }
  /** Un arredo si sposta con la merce, o si vende e se ne compra un altro uguale, già montato. */
  private rearrange(): void {
    const { state, upTo } = this, { id, model, paid } = this.one(state.furniture.filter(({ model: one }) => MODELS[one])), isBack = MODELS[model].room === 'R'
    const place = { ...lot((isBack ? 14 : 2) + upTo(isBack ? 7 : 12), 2 + upTo(isBack ? 5 : 9)), facing: upTo(4) as Facing }, what = `sposta o vende ${model} ${id}`
    if (upTo(2) === 0) this.tell({ do: 'furniture.move', furniture: id, place }, what, 'sposta')
    else if (this.tell({ do: 'furniture.sell', furniture: id, value: paid === 0 ? 0 : MODELS[model].resale }, what, 'vende un arredo')) applyDev(state, { do: 'dev.furniture', model, place, goods: [] })
  }
  /** Si chiude e si riapre: da qui in poi deve essere la stessa partita. */
  private reopen(): void {
    const before = fingerprint(this.state)
    this.state = unpack(JSON.parse(JSON.stringify(pack(this.state))) as ReturnType<typeof pack>)
    assert.equal(fingerprint(this.state), before, this.where())
    this.trip = this.state.tasks.at(0)?.trips.at(0) ?? null
    this.gesture = ownerOf(this.state).gesture
  }

  // ------------------------------------------------------------ com'è il negozio, contato qui

  private shelves(): readonly Seen[] {
    return this.state.furniture.filter((one) => inRoom(one, 'S')).flatMap(({ id, model, shelves }) =>
      shelves.map(({ label, product: held, units }, index) => ({ id, shelf: index + 1, label, held, units, most: held ?? label ? fitsIn(model, (held ?? label)!) : 0 })))
  }
  /** I ripiani di cui parla un lavoro. */
  private readonly chosen = (its: OwnerWork): readonly Seen[] => this.shelves()
    .filter(({ id, shelf, label }) => ('shelves' in its ? its.furniture === id && its.shelves.includes(shelf) : its.kind === 'restockProduct' && its.product === label))
  /** I moduli in cui un prodotto può entrare: suoi, o liberi (ME-39). */
  private modules(product: CatalogId): number {
    return this.state.furniture.filter((one) => inRoom(one, 'R')).flatMap(({ model, shelves }) => shelves.map((shelf) => ({ ...shelf, most: fitsIn(model, product) })))
      .filter((one) => (one.label ?? product) === product && (one.product ?? product) === product).reduce((room, { units, most }) => room + Math.max(0, most - units), 0)
  }
  private dockRoom(product: CatalogId): number {
    return this.state.dock.reduce((room, spot) => (spot && spot.product !== product ? room : room + PRODUCTS[product].crate - (spot?.units ?? 0)), 0)
  }
  private inDock(product: CatalogId): number { return sum(this.state.dock.flatMap((spot) => (spot?.product === product ? [spot] : []))) }
  private inBack(product: CatalogId | null): number {
    return product === null ? 0 : this.inDock(product) + sum(this.state.furniture.filter((one) => inRoom(one, 'R')).flatMap(({ shelves }) => shelves).filter((shelf) => shelf.product === product))
  }

  // ------------------------------------------------------------ ciò che deve valere

  private look(): void {
    const { state } = this, owner = ownerOf(state), task = state.tasks.at(0), before = this.gesture
    // a mano due colli, ognuno di un prodotto solo (ME-58, ME-59)
    const held = new Set(owner.goods.map(({ product }) => product)), trip = task?.trips.at(0) ?? null
    const crates = [...held].reduce((all, product) => all + Math.ceil(sum(owner.goods.filter((stack) => stack.product === product)) / PRODUCTS[product].crate), 0)
    if (crates > 1) this.count('due colli')
    assert.ok(crates <= 2, `${this.where()}: ha in mano ${JSON.stringify(owner.goods)}`)
    // un ripiano arrivato in cima è finito (ME-54)
    if (before?.kind === 'put' && owner.gesture !== before) {
      const tops = this.shelves().filter((one) => !isOld(one) && one.units === one.most && before.parts.some((part) => isAt(one, part)))
      this.left = this.left.filter((one) => !tops.some(({ id, shelf }) => id === one.id && shelf === one.shelf))
    }
    const names = (list: readonly { readonly id: Id; readonly shelf: number }[]): readonly string[] => list.map(({ id, shelf }) => `${id}.${shelf}`).sort()
    if (task) assert.deepEqual(names(task.toFill!.flatMap((place) => (place.at === 'onShelf' ? [{ ...place, id: place.furniture }] : []))), names(this.left), `${this.where()}: i ripiani che restano`)
    if (task && trip && trip !== this.trip && owner.goods.length === 0) this.begins(task.work, trip)
    this.trip = trip
    if (owner.gesture && owner.gesture !== before) this.lasts(owner.gesture, owner.wake! - owner.since)
    this.gesture = owner.gesture
  }
  /** Un viaggio che comincia a mani vuote. */
  private begins(its: OwnerWork, trip: Trip): void {
    const { product, take, put: to } = trip
    assert.ok(sum(take) === sum(to) && sum(take) > 0 && sum(take) <= PRODUCTS[product].crate, `${this.where()}: ${JSON.stringify(trip)}`)
    if (take[0].place.at === 'onShelf') this.toTheBack(product, sum(take), to)
    if (its.kind === 'takeBack') {
      const from = this.chosen(its).filter(({ held }) => held === product)
      assert.ok(take.every((part) => from.some((one) => isAt(one, part))), `${this.where()}: ${JSON.stringify(take)} non è fra i ripiani da svuotare`)
      // un collo pieno, o tutto ciò che c'è, o ciò che ci sta
      if (this.state.deliveries.length === 0) assert.equal(sum(take), Math.min(PRODUCTS[product].crate, sum(from), this.modules(product) + this.dockRoom(product)), this.where())
      return this.count('viaggio di ritorno')
    }
    // prima dallo scarico (ME-56)
    const dock = take.filter(({ place }) => place.at === 'atDock'), freeing = take[0].place.at === 'onShelf'
    if (freeing) this.count('riporta la merce di prima')
    else if (dock.length < take.length) assert.equal(sum(dock), this.inDock(product), `${this.where()}: prende in magazzino, e allo scarico ce n’è ancora`)
    // fra quelli a cui si può portare qualcosa, il primo dell'elenco (ME-57)
    const now = this.chosen(its), open = this.left.flatMap((one) => now.filter((seen) => seen.id === one.id && seen.shelf === one.shelf).map((seen) => ({ ...seen, share: one.share })))
      .filter((one) => this.inBack(one.label) > 0 && (isOld(one) || one.units < one.most))
    const [first] = freeing ? take : to, chosen = open.find((one) => isAt(one, first))
    assert.ok(chosen, `${this.where()}: ${JSON.stringify(first)} non è fra i ripiani da riempire`)
    const skipped = open.filter(({ share }) => share < chosen.share)
    // uno più vuoto si salta solo se la merce che c'è sopra non ha dove andare (ME-51)
    assert.ok(skipped.every(isOld), `${this.where()}: ce n’è uno più vuoto di ${JSON.stringify(chosen)}`)
    if (skipped.length > 0) this.count('salta un ripiano')
    this.count('viaggio')
  }
  /** ME-51: ciò che si riporta va in magazzino, e allo scarico solo ciò che lì non entra. Con una consegna in viaggio il suo posto non si può usare. */
  private toTheBack(product: CatalogId, units: number, to: Trip['put']): void {
    if (this.state.deliveries.length > 0) return
    assert.equal(sum(to.filter(({ place }) => place.at === 'inStockroom')), Math.min(units, this.modules(product)), `${this.where()}: ${JSON.stringify(to)}`)
  }
  /** Quanto dura un gesto (ME-63). Tutti i ripiani di questi due frigoriferi stanno dietro un'anta che gira. */
  private lasts(gesture: Gesture, time: number): void {
    if (gesture.kind !== 'take' && gesture.kind !== 'put') return
    const { kind, product, parts } = gesture, units = sum(parts), { size, crate } = PRODUCTS[product]
    const doors = parts.filter(({ place }) => place.at === 'onShelf' && this.state.furniture.find(({ id }) => id === place.furniture)!.model.startsWith('fridge')).length * 1.5
    const minutes = kind === 'put' && parts[0].place.at === 'onShelf' ? 0.5 + Math.ceil(Math.round(units * size * 100) / 500) : Math.ceil(units / crate)
    assert.equal(time, (minutes + doors) * 1_000, `${this.where()}: ${JSON.stringify(gesture)}`)
    this.count(kind === 'put' ? 'posa' : 'prende')
  }
  /** ME-54: i ripiani che restano sono pieni, o di quel prodotto nel retro non c'è più niente. O ciò che c'era sopra non ha dove andare (ME-51). */
  private filled(its: OwnerWork): void {
    const now = this.chosen(its)
    for (const { id, shelf } of this.left) for (const one of now.filter((seen) => seen.id === id && seen.shelf === shelf && seen.label !== null)) {
      if (isOld(one)) this.count('resta la merce di prima')
      else assert.ok(one.units === one.most || this.inBack(one.label) === 0, `${this.where()}: ha finito, ma c'è ancora da portare in ${JSON.stringify(one)}`)
    }
    this.count('finisce')
  }
  /** ME-51: non resta niente, o ciò che resta non ha dove andare. */
  private emptied(its: OwnerWork): void {
    for (const one of this.chosen(its)) {
      if (one.held === null) continue
      if (this.state.deliveries.length === 0) assert.equal(this.modules(one.held) + this.dockRoom(one.held), 0, `${this.where()}: ha finito, ma c'è posto per ${JSON.stringify(one)}`)
      this.count('resta sul ripiano')
    }
    this.count('svuota')
  }
}

test('merce che va e viene a caso: ogni viaggio, ogni gesto e ogni fine sono quelli del capitolo 3, e i conti tornano sempre (ME-51, ME-54, ME-56…59, ME-63)', (context) => {
  const all: Record<string, number> = {}
  for (let seed = 1; seed <= GAMES; seed++) {
    const one = new Afternoon(seed)
    one.play()
    for (const [what, times] of Object.entries(one.tally)) all[what] = (all[what] ?? 0) + times
  }
  context.diagnostic(JSON.stringify(all))
  const often = ['viaggio', 'due colli', 'viaggio di ritorno', 'finisce', 'svuota', 'cambia lavoro', 'restock.full', 'restock.nothing', 'takeBack.nothing', 'vende', 'vende un arredo', 'sposta']
  for (const what of often) assert.ok(all[what] > 40, `${what}: ${all[what]}`)
  for (const what of ['riporta la merce di prima', 'takeBack.noRoom', 'resta sul ripiano', 'resta la merce di prima']) assert.ok(all[what] > 4, `${what}: ${all[what]}`)
})
