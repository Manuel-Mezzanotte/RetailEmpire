// Un negozio in cui succede di tutto, a caso ma sempre uguale per lo stesso seme: gente che entra, cammina ed esce, arredi che
// arrivano, merce che passa di mano, soldi che si muovono, clic del giocatore. Finché le altre regole non ci sono, è il modo di
// mettere alla prova tutto insieme ciò che sta sotto di loro.
import { PAPER_BAGS, PRODUCTS, SUPPLIES, TREE_NODES, fits, getFurniture, getGoods } from '../../src/catalog'
import { advance, apply, type State } from '../../src/rules'
import { beside } from '../../src/rules/beside'
import { resaleOf } from '../../src/rules/commands/furniture-sell'
import { unloadWaiting } from '../../src/rules/goods/deliveries'
import { moveUnits, unitsOf, type Where } from '../../src/rules/goods/move'
import { billOf } from '../../src/rules/goods/order'
import { allowed } from '../../src/rules/goods/passages'
import { pickedFrom, reservesOf, roomFor, unitsFree, type Reserves } from '../../src/rules/goods/reserved'
import { contentsOf } from '../../src/rules/goods/stay'
import { isStorage } from '../../src/rules/goods/storage'
import { openFamily } from '../../src/rules/growth/open'
import { pay } from '../../src/rules/money/pay'
import { watch } from '../../src/rules/notices/watch'
import { ownerOf } from '../../src/rules/people/owner'
import { enter, leave } from '../../src/rules/people/people'
import { checkPlacement } from '../../src/rules/placement'
import { finishBuilding } from '../../src/rules/plan/building'
import { addFurniture } from '../../src/rules/plan/furniture'
import { canStand, planOf, type Walkers } from '../../src/rules/plan/plan'
import type { PersonState, Stay } from '../../src/rules/state'
import { whyNotWork } from '../../src/rules/tasks/jobs'
import { taskOf } from '../../src/rules/tasks/list'
import { checkTrips } from '../../src/rules/tasks/tasks'
import { setWake } from '../../src/rules/time/wakes'
import { sendTo } from '../../src/rules/walk/walk'
import { cellFrom, cellNumber, type CatalogId, type Facing } from '../../src/shared/basics'
import { payAll } from './sales'
import { at, go } from './shop'
import { onTheWay } from './stock'

/** Ciò che si compra adesso: i prodotti, e le buste delle casse. */
const PRODUCTS_NOW = PRODUCTS.filter(({ phase }) => phase === 1), GOODS_NOW = [...PRODUCTS_NOW, ...SUPPLIES.filter(({ phase }) => phase === 1)]
const MODELS = ['wall-shelf-small', 'wall-shelf-small', 'fridge-single-door', 'storage-rack-small', 'checkout-compact'] as const

export class BusyShop {
  /**
   * `seed` va avanti a ogni tiro: con lo stato e con lui un altro `BusyShop` continua uguale. `crowd`: quanti clienti al massimo;
   * `rest`: quanto dura al massimo una sosta.
   */
  constructor(readonly state: State, public seed: number, private readonly crowd = 12, private readonly rest = 4_000) {}
  /** Se è vero nessuno porta via le buste dalle casse: escono solo con gli scontrini. */
  leaveBags = false
  /** Se è vero di buste non se ne ordinano: quelle che ci sono restano le sole. */
  noMoreBags = false

  /** Un numero da 0 a n−1. Un generatore qualsiasi: quello del gioco serve alle regole. */
  private readonly upTo = (n: number): number => {
    this.seed = (Math.imul(this.seed, 1_103_515_245) + 12_345) >>> 0
    return Math.floor((this.seed / 4_294_967_296) * n)
  }

  /** Un passo delle regole, e forse qualcosa che succede. */
  step(): void {
    advance(this.state, this.state.now + 100)
    this.act()
  }
  /** Ciò che succede fra un passo e l'altro. */
  act(): void {
    const { state, upTo } = this
    // chi ha una visita vera fa da sé
    for (const person of state.people.slice()) if (person.kind === 'customer' && person.visit === null && person.wake === null) this.decide(person)
    if (upTo(12) === 0) this.click()
    if (upTo(20) === 0 && state.people.length <= this.crowd) this.arrive()
    if (upTo(30) === 0 && state.furniture.length < 80) this.build()
    if (upTo(40) === 0) this.rearrange()
    if (upTo(8) === 0) this.assign()
    if (upTo(3) === 0) this.carry()
    if (upTo(40) === 0 && state.deliveries.length < 3) this.order()
    if (upTo(25) === 0) this.money()
    if (upTo(200) === 0) openFamily(state, TREE_NODES[upTo(TREE_NODES.length)].id)
    if (upTo(60) === 0 && state.notices.length > 0) apply(state, { do: 'notice.read', notices: [this.one(state.notices).id] })
    // nel gioco ciò che si muove qui succede quando suona una sveglia: dopo si riprova a scaricare il camion, e si guarda che cosa non va
    unloadWaiting(state)
    if (beside(state).watchNow) watch(state)
  }

  /** Fa entrare subito altri clienti, finché non sono `customers`. */
  fill(customers: number): void { while (this.state.people.length <= customers) this.arrive() }

  private one<T>(list: readonly T[]): T { return list[this.upTo(list.length)] }
  /** Una casella del lotto in cui si può stare. */
  private free(who: Walkers): number {
    for (;;) {
      const cell = cellNumber(at(1 + this.upTo(24), 1 + this.upTo(20)))
      if (canStand(planOf(this.state), cell, who)) return cell
    }
  }
  private click(): void {
    const { state, upTo } = this
    if (state.tasks.length > 1 && upTo(3) === 0) return this.shuffle()
    // chi ha un lavoro quasi sempre lo si lascia finire: un montaggio dura decine di minuti, e così qualcuno arriva in fondo
    if (taskOf(state, ownerOf(state)) && upTo(20) > 0) return
    const what = upTo(20)
    if (what === 0) apply(state, { do: 'owner.stop' })
    else if (what === 1) apply(state, { do: 'time.pause', on: upTo(2) === 0 })
    else if (what < 4) this.buildOne()
    else if (what < 11) this.restock()
    else if (what < 14) this.takeBack()
    else if (what < 16) apply(state, { do: 'owner.work', work: { kind: 'store' } })
    else if (what === 16) apply(state, { do: 'owner.work', work: { kind: 'putBack' } })
    // una casella qualsiasi, anche occupata, irraggiungibile o fuori dal lotto
    else apply(state, go(upTo(30) - 2, upTo(28) - 2))
  }
  /** Un lavoro della lista esce, o va davanti a un altro, o in fondo: il primo che cambia si interrompe (PA-128). */
  private shuffle(): void {
    const { state, upTo } = this, task = this.one(state.tasks).id
    apply(state, upTo(3) === 0 ? { do: 'owner.drop', task } : { do: 'owner.sort', task, before: upTo(4) === 0 ? null : this.one(state.tasks).id })
  }
  /** «Monta», di solito su un pacco; ogni tanto su un arredo qualsiasi, e allora si rifiuta. */
  private buildOne(): void {
    const { furniture } = this.state, parcels = furniture.filter(({ state }) => state === 'parcel')
    apply(this.state, { do: 'owner.work', work: { kind: 'build', furniture: this.one(parcels.length > 0 && this.upTo(5) > 0 ? parcels : furniture).id } })
  }
  /** «Rifornisci»: dei ripiani di un arredo, ogni tanto uno che non c'è, o tutti quelli di un prodotto. Di solito c'è qualcosa da portarci. */
  private restock(): void {
    const { state, upTo } = this, inBack = this.sources(reservesOf(state)).filter(({ where }) => where.at !== 'onShelf').map(({ product }) => product)
    const all = state.furniture.filter(({ shelves }) => shelves.length > 0), able = all.filter(({ shelves }) => shelves.some(({ label }) => label !== null && inBack.includes(label)))
    if (all.length === 0) return
    const furniture = this.one(able.length > 0 && upTo(5) > 0 ? able : all), { label } = this.one(furniture.shelves)
    if (label !== null && upTo(3) === 0) return void apply(state, { do: 'owner.work', work: { kind: 'restockProduct', product: label } })
    const some = furniture.shelves.map((_, index) => index + 1).filter(() => upTo(3) > 0)
    apply(state, { do: 'owner.work', work: { kind: 'restock', furniture: furniture.id, shelves: upTo(20) === 0 ? [...some, 99] : some } })
  }
  /** «Riporta in magazzino»: di solito tutti i ripiani di un arredo da cui c'è qualcosa da riportare, ogni tanto alcuni di uno qualsiasi. */
  private takeBack(): void {
    const { state, upTo } = this, all = state.furniture.filter(({ shelves }) => shelves.length > 0)
    const works = all.map(({ id, shelves }) => ({ kind: 'takeBack', furniture: id, shelves: shelves.map((_, index) => index + 1) }) as const)
    const able = works.filter((its) => whyNotWork(state, ownerOf(state), its) === null)
    if (able.length > 0 && upTo(5) > 0) return void apply(state, { do: 'owner.work', work: this.one(able) })
    if (works.length > 0) { const its = this.one(works); apply(state, { do: 'owner.work', work: { ...its, shelves: its.shelves.filter(() => upTo(3) > 0) } }) }
  }
  /** Un ripiano o un modulo cambia prodotto. Di solito è uno che c'è già, così c'è qualcosa da portare; ogni tanto uno che lì non va. */
  private assign(): void {
    const { state, upTo } = this, able = state.furniture.filter(({ state: stage, shelves }) => stage === 'ready' && shelves.length > 0)
    if (able.length === 0) return
    const { id, model, shelves } = this.one(able), known = this.sources(reservesOf(state)).map(({ product }) => product), all = GOODS_NOW.map((goods) => goods.id)
    const goods = (upTo(4) > 0 ? known : all).filter((product) => upTo(20) === 0 || fits(getFurniture(model), getGoods(product)))
    const some = shelves.map((_, index) => index + 1).filter(() => upTo(3) === 0)
    apply(state, { do: 'shelf.assign', furniture: id, shelves: some, product: goods.length === 0 || upTo(8) === 0 ? null : this.one(goods) })
  }
  private arrive(): void {
    const customer = enter(this.state, { kind: 'customer', look: this.upTo(1_000_000), wardrobe: 1, cell: this.free('customers'), facing: this.upTo(4) as Facing })
    this.wander(customer)
    if (customer.wake === null) leave(this.state, customer)
  }
  private wander(customer: PersonState): void {
    for (let tries = 0; tries < 5 && customer.wake === null; tries++) sendTo(this.state, customer, this.free('customers'))
  }
  /** Un cliente fermo: aspetta un po', va da qualche altra parte, o paga ciò che ha e se ne va. */
  private decide(customer: PersonState): void {
    if (this.upTo(2) === 0) return setWake(this.state, 'person', customer, this.state.now + this.upTo(this.rest))
    if (this.upTo(4) > 0) this.wander(customer)
    if (customer.wake !== null) return
    if (customer.goods.length > 0) payAll(this.state, customer)
    leave(this.state, customer)
  }
  /** Un arredo dove si può posare, anche addosso a qualcuno: comprato davvero, o già a qualunque punto della sua strada. */
  private build(): void {
    const model = this.one(MODELS)
    for (let tries = 0; tries < 10; tries++) {
      const cell = this.upTo(2) === 0 ? this.one(this.state.people).cell : this.free('squad'), place = { ...cellFrom(cell), facing: this.upTo(4) as Facing }
      if (checkPlacement(planOf(this.state), { model }, place, Infinity)) continue
      if (this.upTo(3) === 0) return void apply(this.state, { do: 'furniture.buy', model, place, cost: getFurniture(model).price })
      addFurniture(this.state, { model, place, paid: this.upTo(50_000), state: this.one(['ghost', 'parcel', 'ready', 'ready'] as const) })
      return watch(this.state)      // come dopo ogni comando
    }
  }
  /** Un cantiere: arrivano pacchi, si sposta e si vende di continuo, e un pacco che nessuno sta montando è pronto. Dice se ne ha finito uno. */
  works(): boolean {
    const { state, upTo } = this
    for (let tries = 0; tries < 6 && state.furniture.length < 90; tries++) {
      const model = this.one(MODELS), place = { ...cellFrom(this.free('customers')), facing: upTo(4) as Facing }
      if (checkPlacement(planOf(state), { model }, place, Infinity)) continue
      addFurniture(state, { model, place, paid: 0, state: 'parcel' })
      break
    }
    if (upTo(2) === 0) this.rearrange()
    const parcels = state.furniture.filter(({ id, state: stage }) => stage === 'parcel' && !state.tasks.some(({ work }) => work.kind === 'build' && work.furniture === id))
    if (parcels.length === 0 || upTo(2) === 0) return false
    finishBuilding(state, this.one(parcels))
    return true
  }
  /** Un arredo qualsiasi si sposta o si vende, con quello che ha dentro: spesso non si può, e allora non succede niente. */
  private rearrange(): void {
    const { state, upTo } = this, furniture = this.one(state.furniture)
    if (upTo(3) === 0) return void apply(state, { do: 'furniture.sell', furniture: furniture.id, value: resaleOf(furniture) })
    const place = { ...cellFrom(upTo(2) === 0 ? this.one(state.people).cell : this.free('squad')), facing: upTo(4) as Facing }
    apply(state, { do: 'furniture.move', furniture: furniture.id, place })
  }
  private money(): void {
    const amount = 1 + this.upTo(20_000)
    pay(this.state, this.one([
      { kind: 'goods', about: 1, lines: [{ product: 'rice', units: 1, price: amount }], transport: 250 }, { kind: 'furniture', amount: 0 - amount, about: null }, { kind: 'resale', amount, about: null },
    ] as const))
  }

  /** Un ordine vero, che a volte si rifiuta; oppure una consegna che arriva presto, anche se poi non ci sta: qualcosa resta sul camion. */
  private order(): void {
    const { state, upTo } = this
    const goods = this.noMoreBags ? PRODUCTS_NOW : GOODS_NOW, lines = Array.from({ length: 1 + upTo(2) }, () => ({ product: this.one(goods).id, crates: 1 + upTo(upTo(9) === 0 ? 9 : 2) }))
    if (upTo(3) === 0) return void apply(state, { do: 'goods.order', lines, cost: billOf(lines).total })
    // il camion, se ha appena finito, deve fare in tempo ad andarsene e a tornare: nel gioco ha sempre almeno due ore
    onTheWay(state, 33 + upTo(30), lines.map(({ product, crates }) => [product, crates * getGoods(product).crate]))
  }
  /**
   * Dei pezzi passano da un posto a un altro, fra tutti i passaggi che adesso si possono fare: un cliente compra, o il proprietario sposta
   * qualcosa senza camminare. Ciò che è promesso a un viaggio non si tocca (ME-06, ME-07), e nemmeno ciò che un cliente vero sta prendendo; da un
   * ripiano in sala però si compra (ME-51).
   */
  private carry(): void {
    const { state, upTo } = this, reserves = reservesOf(state), sources = this.sources(reserves)
    if (sources.length === 0) return
    const from = this.one(sources), targets = this.targets(from.where, from.product, reserves)
    if (targets.length === 0) return
    const to = this.one(targets), by = 'person' in to.where ? to.where.person : ownerOf(state).id
    moveUnits(state, { product: from.product, units: 1 + upTo(Math.min(from.units, to.room)), from: from.where, to: to.where, by })
    checkTrips(state)
  }
  /** I posti in cui la merce sta ferma: i sei dello scarico, i moduli e i ripiani. */
  private places(): Stay[] {
    const { dock, furniture } = this.state
    return [
      ...dock.map((_, crate) => ({ at: 'atDock', crate }) as const),
      ...furniture.flatMap(({ id, model, shelves }) => shelves.map((_, index) => ({ at: isStorage(getFurniture(model)) ? 'inStockroom' : 'onShelf', furniture: id, shelf: index + 1 }) as const)),
    ]
  }
  /** Chi lavora ha le mani occupate da ciò che fa: la merce gli arriva e se ne va solo alla fine di un suo gesto. */
  private get idle(): PersonState | null { const owner = ownerOf(this.state); return taskOf(this.state, owner) ? null : owner }
  private sources(reserves: Reserves): { where: Where; product: CatalogId; units: number }[] {
    const { state, idle } = this
    return [
      ...this.places().flatMap((where) => {
        const there = contentsOf(state, where)
        return there?.product && !(this.leaveBags && where.at === 'onShelf' && there.product === PAPER_BAGS) ? [{ where, product: there.product, units: where.at === 'onShelf' ? there.units - pickedFrom(state, where) : unitsFree(state, where, there.product, reserves) }] : []
      }),
      ...(idle?.goods.map(({ product, units }) => ({ where: { at: 'carried', person: idle.id } as const, product, units })) ?? []),
    ].filter(({ units }) => units > 0)
  }
  private targets(from: Where, product: CatalogId, reserves: Reserves): { where: Where; room: number }[] {
    const { state, idle } = this, { crate, department } = getGoods(product)
    const all: { where: Where; room: number }[] = [
      ...this.places().map((where) => ({ where, room: roomFor(state, where, product, reserves) })),
      ...state.people.filter(({ kind, visit }) => kind === 'customer' && visit === null).map(({ id }) => ({ where: { at: 'withCustomer', person: id } as const, room: department === null ? 0 : 12 })),
      // a mano, un collo di un prodotto solo (ME-58)
      ...(idle?.goods.every((stack) => stack.product === product) ? [{ where: { at: 'carried', person: idle.id } as const, room: crate - unitsOf(idle.goods, product) }] : []),
    ]
    const same = (to: Where) => JSON.stringify(to) === JSON.stringify(from)
    return all.filter(({ where, room }) => room > 0 && allowed(from.at, where.at, product) && !same(where))
  }
}
