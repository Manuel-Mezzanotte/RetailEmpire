// Il quaderno del proprietario: dove cammina, che cosa prende e dove lo posa, rifatto da capo da PA-31…38, PA-115…117, PA-124, PA-128, PA-129, CO-61…64 e
// ME-46, ME-50…66. Il tempo salta da un fatto al fatto dopo: arriva un pacco o una consegna, finisce un passo o un gesto.
import type { CatalogId, Facing, Id } from '../../src/shared/basics'
import type { OwnerWork } from '../../src/shared/commands'
import type { Reason } from '../../src/shared/reasons'
import { CHECKOUT, MODELS, PRODUCTS, WALKS, beside, cellsOf, fitsIn, indoors, letter, named, type Cell, type Spot, type Written } from './by-hand'
import { Storebook, isDock, settle, sum, type Held, type Part, type Where } from './by-hand-goods'
import { Roads } from './by-hand-roads'

/** Un minuto di gioco, e un passo: 2,5 caselle al minuto (PA-37). */
const MINUTE = 1_000, STEP = 400

/** Il viaggio di un collo, di un prodotto solo, con i posti da cui prenderlo e quelli in cui va (ME-58). Ciò che è fatto si toglie. */
interface Trip { readonly product: CatalogId; take: Part[]; put: Part[] }
/**
 * `list`: i ripiani che restano da riempire a un «Rifornisci», nell'ordine in cui si fanno. Di che prodotto sono lo dice il cartellino.
 * `trips`: i suoi colli; `begun`: se è già toccato a lui almeno una volta (PA-128).
 */
interface Job { readonly work: OwnerWork; list: Where[]; trips: Trip[]; begun: boolean }
/** ME-58. */
const BY_HAND = 2
/** I lavori in cui si porta della merce; «Rimetti a posto» porta solo quella che ha già in mano. */
const CARRIES: readonly OwnerWork['kind'][] = ['restock', 'restockProduct', 'store', 'takeBack', 'putBack']
const isHeld = ({ take, put }: Trip): boolean => sum(put) > sum(take)
export type Gesture = { readonly kind: 'build'; readonly id: Id } | { readonly kind: 'take' | 'put'; readonly product: CatalogId; readonly parts: readonly Part[] }
type Next = { readonly go: readonly Cell[] } | { readonly does: Gesture } | null

/** Un lavoro in una riga, con le voci sempre nello stesso ordine. */
export const told = (work: OwnerWork): string => Object.entries(work).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, value]) => `${key} ${String(value)}`).join(', ')
const same = (a: Gesture | null, b: Gesture): boolean => JSON.stringify(a) === JSON.stringify(b)
/** I ripiani in ordine e una volta sola. */
const tidy = (work: OwnerWork): OwnerWork => ('shelves' in work ? { ...work, shelves: [...new Set(work.shelves)].sort((a, b) => a - b) } : work)
/** Prende tanti pezzi da questi posti, dal primo. */
function share(units: number, places: readonly Part[]): Part[] {
  let left = units
  return places.flatMap(({ where, units: there }) => {
    const some = Math.min(left, there)
    left -= some
    return some > 0 ? [{ where, units: some }] : []
  })
}
/** A parità di tutto il resto: l'arredo comprato prima, e il suo ripiano con il numero più basso. */
const byShelf = (a: Where, b: Where): number => {
  const [one, other] = [a, b].map((where) => (isDock(where) ? [0, Number(where.slice(1))] : where.split('.').map(Number)))
  return one[0] - other[0] || one[1] - other[1]
}
const isCheckout = (model: CatalogId): boolean => model === CHECKOUT
const has = (cells: readonly Cell[], [col, row]: Cell): boolean => cells.some((cell) => cell[0] === col && cell[1] === row)

export class Workbook extends Storebook {
  /** La lista dei lavori (PA-128): il primo è quello in corso, gli altri aspettano. */
  jobs: Job[] = []
  get job(): Job | null { return this.jobs.at(0) ?? null }
  gesture: Gesture | null = null
  /** La casella che sta lasciando; `owner` è già quella d'arrivo. */
  from: Cell | null = null
  /** Quando finisce il passo o il gesto. */
  until: number | null = null
  /** Quando ha cominciato il gesto. */
  since = 0
  private heading: Facing | null = null
  /**
   * A quali pezzi in mano sta cercando un posto: quelli di un viaggio, o quelli che non sono di nessuno, tutti o di un prodotto solo. `null`: non li sta
   * cercando per ciò che ha in mano, ma per un collo ancora da prendere.
   */
  private about: { readonly trip: Trip | null; readonly product: CatalogId | null } | null = null
  /** Un ordine nuovo mentre cammina: finito il passo si riparte come da fermi. */
  private afresh = false
  private goal: Cell | null = null
  /** Se ha un lavoro, o sta andando dove si è cliccato: allora c'è «Fermati». */
  get isBusy(): boolean { return this.job !== null || (this.goal !== null && (this.from !== null || !has([this.goal], this.owner))) }
  /** Il montaggio già fatto di ogni pacco (CO-62). */
  readonly built = new Map<Id, number>()
  private map: Roads | null = null

  /** Un quaderno uguale, che va avanti per conto suo. */
  copy(): Workbook { return Object.assign(new Workbook(this.balance), structuredClone({ ...this, map: null })) }

  /** Le persone camminano sopra una sagoma, finché non arriva il pacco (CO-49). */
  private roads(): Roads { return this.map ??= new Roads(this.pieces.filter(({ stage }) => stage !== 'ghost')) }
  /** I viaggi, nell'ordine in cui si faranno: quelli del primo lavoro, poi quelli già cominciati per gli altri (ME-58). */
  get trips(): readonly Trip[] { return this.jobs.flatMap(({ trips }) => trips) }
  /** Di chi sono i pezzi in mano: il primo viaggio ha i primi presi del suo prodotto, e così via. `loose`: quelli che non sono di nessuno. */
  private owners(): { readonly of: ReadonlyMap<Trip, readonly Held[]>; readonly loose: readonly Held[] } {
    const left = this.hands.map((one) => ({ ...one })), of = new Map<Trip, readonly Held[]>()
    for (const trip of this.trips) {
      const its: Held[] = []
      let wanted = sum(trip.put) - sum(trip.take)
      for (const one of left) if (one.product === trip.product && wanted > 0 && one.units > 0) {
        const units = Math.min(wanted, one.units)
        its.push({ ...one, units })
        one.units -= units
        wanted -= units
      }
      of.set(trip, its)
    }
    return { of, loose: left.filter(({ units }) => units > 0) }
  }
  /** Il posto per ciò che arriverà, oltre a quello dei pezzi che tornano da dove sono partiti: sono gli stessi. */
  protected override promised(without?: Written): readonly (Part & { readonly product: CatalogId })[] {
    const { of } = this.owners()
    return this.trips.flatMap((trip) => {
      const its = of.get(trip) ?? []
      if (trip === this.about?.trip || (without && its.some(({ home }) => home.startsWith(`${without.id}.`)))) return []
      return trip.put.map(({ where, units }) => ({ where, product: trip.product, units: Math.max(0, units - sum(its.filter(({ home }) => home === where))) }))
    })
  }
  /** Ciò che è tenuto da parte per altri pezzi, mentre si decide di alcuni: dove vanno, e da dove sono partiti (ME-06, ME-07, PA-129). */
  private others(): readonly (Part & { readonly product: CatalogId })[] {
    const { about } = this, { of, loose } = this.owners()
    const mine = !about ? [] : about.trip ? of.get(about.trip) ?? [] : loose.filter(({ product }) => about.product === null || about.product === product)
    const homes = [...loose, ...[...of.values()].flat()].filter((one) => !mine.includes(one))
    return [...homes.map(({ product, units, home }) => ({ where: home, product, units })), ...this.promised()].filter(({ units }) => units > 0)
  }
  /** Chi ha della merce in mano non passa mai da un ingresso (CO-12). */
  private who(): 'squad' | 'goods' { return this.hands.length > 0 ? 'goods' : 'squad' }

  // ------------------------------------------------------------ il tempo

  /** Va avanti fino a quell'istante, un fatto alla volta. Ciò che arriva era deciso da prima, quindi a pari minuto viene prima di lui. */
  override wait(time: number): void {
    const end = this.now + time
    for (;;) {
      const parcel = this.pieces.filter(({ stage }) => stage === 'ghost').sort((a, b) => a.arrives - b.arrives || a.id - b.id).at(0)
      const delivery = this.deliveries.find(({ here }) => !here)
      const coming = Math.min(parcel?.arrives ?? Infinity, delivery?.arrives ?? Infinity), at = Math.min(coming, this.until ?? Infinity)
      if (at > end) break
      this.now = at
      if (at < coming) this.finished()
      else if (parcel?.arrives === at && !(delivery?.arrives === at && delivery.order < parcel.id)) {
        parcel.stage = 'parcel'
        this.planChanged()
      } else if (delivery) this.landed(delivery)
    }
    this.now = end
  }
  /** Finisce un passo, o un gesto: solo adesso la merce cambia posto (ME-04). */
  private finished(): void {
    const { gesture } = this
    this.stand(this.afresh || gesture !== null)
    if (gesture) this.done(gesture)
    this.decide()
  }
  private stand(afresh: boolean): void {
    this.from = null
    this.until = null
    this.gesture = null
    this.afresh = false
    if (afresh) this.heading = null
  }
  private done(gesture: Gesture): void {
    if (gesture.kind === 'build') {
      this.get(gesture.id).stage = 'ready'
      this.built.delete(gesture.id)
      this.fresh.add(gesture.id)
      return this.unload()
    }
    const { kind, product, parts } = gesture, trip = this.nowOn()
    if (!trip) throw new Error('un gesto senza un viaggio')
    let fewer = 0
    for (const { where, units } of parts) {
      // da un ripiano in sala prende ciò che i clienti non hanno comprato mentre ci metteva le mani (ME-51)
      const some = kind === 'take' ? Math.min(units, this.there(where).units) : units
      this.change(where, product, kind === 'take' ? 0 - some : some)
      if (kind === 'put') this.release(product, some, where)
      else if (some > 0) this.grab(product, some, where)
      fewer += units - some
    }
    trip[kind] = trip[kind].filter(({ where }) => !parts.some((part) => part.where === where))
    if (fewer > 0) trip.put = share(sum(trip.put) - fewer, trip.put)
    // ME-54: un ripiano arrivato in cima è finito, anche se poi qualcuno ne compra
    if (kind === 'put') for (const job of this.jobs) job.list = job.list.filter((where) => !parts.some((part) => part.where === where) || this.lacks(where) > 0)
    for (const job of this.jobs) job.trips = job.trips.filter(({ put }) => put.length > 0)
    this.unload()
    if (kind === 'take') this.another()
  }
  /** Due colli dallo stesso posto in mano sono una cosa sola. */
  private grab(product: CatalogId, units: number, home: Where): void {
    const same = this.hands.find((one) => one.product === product && one.home === home)
    if (same) same.units += units
    else this.hands.push({ product, units, home })
  }
  /** Posa dei pezzi: prima quelli che erano partiti proprio da lì, poi quelli presi per primi. Il posto da cui venivano torna libero. */
  private release(product: CatalogId, units: number, to: Where): void {
    const its = this.hands.filter((one) => one.product === product)
    let left = units
    for (const one of [...its.filter(({ home }) => home === to), ...its.filter(({ home }) => home !== to)]) {
      const some = Math.min(one.units, left)
      one.units -= some
      left -= some
    }
    this.hands = this.hands.filter((one) => one.units > 0)
  }

  /**
   * Un quaderno uguale, con i pezzi come si vedono: per i conti passano a gesto finito (ME-04), ma sul ripiano arrivano uno dopo l'altro, tutti
   * distanti uguale. Vale per i ripiani della sala, anche quando si svuotano; i colli del retro si muovono interi.
   */
  seen(): Workbook {
    const seen = this.copy(), { gesture, until } = seen
    if (!gesture || gesture.kind === 'build' || until === null) return seen
    const isPut = gesture.kind === 'put', parts = gesture.parts.filter(({ where }) => this.onSale(where)).map(({ where, units }) => ({ where, units: isPut ? units : Math.min(units, this.there(where).units) }))
    const each = (until - this.since) / sum(parts)
    let at = this.since
    for (const { where, units } of parts) for (let piece = 0; piece < units; piece++) {
      at += each
      // un soffio, perché la somma di tanti pezzetti non cada un attimo dopo
      if (at > this.now + 0.001) return seen
      seen.change(where, gesture.product, isPut ? 1 : -1)
      if (isPut) seen.release(gesture.product, 1, where)
      else seen.grab(gesture.product, 1, where)
    }
    return seen
  }

  // ------------------------------------------------------------ che cosa fare adesso

  /** `isNew`: il primo lavoro comincia, o ricomincia, adesso. */
  private decide(isNew = false): void {
    const next = this.upNow(isNew)
    if (next && 'does' in next) {
      this.stand(true)
      this.gesture = next.does
      this.since = this.now
      this.until = this.now + this.lasts(next.does)
      return
    }
    const side = next && this.roads().route(this.owner, next.go, this.who(), this.heading)?.at(0)
    if (side === null || side === undefined) {
      this.stand(true)
      this.goal = null
      // non ci si arriva più: tocca al prossimo (PA-38, PA-129)
      if (this.jobs.shift()) this.decide(true)
      return
    }
    this.gesture = null
    this.from = this.owner
    this.owner = beside(this.owner, side)
    this.heading = side
    this.until = this.now + STEP
  }
  /** Ciò che deve fare adesso. Un lavoro finito, o che non si può cominciare, esce, e nello stesso istante tocca al prossimo (PA-129). */
  private upNow(isNew: boolean): Next {
    let starts = isNew
    for (let { job } = this; job; { job } = this) {
      // se il suo collo è già in mano, si può fare di sicuro
      if (!job.begun && (job.trips.length > 0 || this.alone(job.work) === null)) {
        job.begun = true
        job.list = job.work.kind === 'restock' || job.work.kind === 'restockProduct' ? this.toFill(job.work) : []
      }
      if (job.begun) this.load(starts)
      const next = job.begun ? this.next() : null
      if (next) return next
      this.jobs.shift()
      this.heading = null
      starts = true
    }
    return this.next()
  }
  private next(): Next {
    const { job } = this
    if (!job) return this.goal && !has([this.goal], this.owner) ? { go: [this.goal] } : null
    if (job.work.kind === 'build') {
      const { furniture } = job.work, piece = this.pieces.find(({ id }) => id === furniture)
      if (piece?.stage !== 'parcel') return null
      const around = this.roads().around(piece)
      return has(around, this.owner) ? { does: { kind: 'build', id: piece.id } } : { go: around }
    }
    // finito il suo, tocca al prossimo: il collo che ha già in mano per lui lo porta quello. Se gli resta altro da fare, prima posa quello e poi riparte
    const trip = job.trips.length > 0 || this.choose(job) ? this.nowOn() : null
    return trip ? this.nextStop(trip) : null
  }
  /** Il collo di cui si occupa: prima li prende tutti, poi li posa nello stesso ordine (ME-58). */
  private nowOn(): Trip | undefined { return this.trips.find(({ take }) => take.length > 0) ?? this.trips.at(0) }
  /** La prossima fermata di un viaggio. */
  private nextStop(trip: Trip): Exclude<Next, null> {
    const kind = trip.take.length > 0 ? 'take' : 'put', [first] = trip[kind], cells = this.before(first.where)
    if (!has(cells, this.owner)) return { go: cells }
    // un ripiano in sala si sistema da solo; per il resto si fa insieme tutto ciò a cui si arriva da qui (ME-63)
    const parts = kind === 'put' && this.onSale(first.where) ? [first] : trip[kind].filter(({ where }) => !(kind === 'put' && this.onSale(where)) && has(this.before(where), this.owner))
    return { does: { kind, product: trip.product, parts } }
  }
  private before(where: Where): readonly Cell[] {
    return isDock(where) ? this.roads().besideCrate(Number(where.slice(1))) : this.roads().before(this.pieceOf(where), Number(where.split('.')[1]))
  }
  private pieceOf(where: Where): Written { return this.get(Number(where.split('.')[0])) }
  private onSale(where: Where): boolean { return !isDock(where) && MODELS[this.pieceOf(where).model].room === 'S' }

  /** ME-63, in millesimi di minuto. Montare dura quanto manca (CO-61, CO-62). */
  private lasts(gesture: Gesture): number {
    if (gesture.kind === 'build') return MODELS[this.get(gesture.id).model].build * MINUTE - (this.built.get(gesture.id) ?? 0)
    const { size, crate } = PRODUCTS[gesture.product], units = sum(gesture.parts)
    const doors = gesture.parts.filter(({ where }) => !isDock(where) && MODELS[this.pieceOf(where).model].doors).length * 1.5 * MINUTE
    if (gesture.kind === 'put' && this.onSale(gesture.parts[0].where)) return doors + 0.5 * MINUTE + Math.ceil(Math.round(units * size * 100) / 500) * MINUTE
    return doors + Math.ceil(units / crate) * MINUTE
  }

  // ------------------------------------------------------------ i viaggi (ME-46, ME-50…58, ME-65, ME-66)

  /**
   * I colli di adesso: quelli che vanno ancora bene restano, di uno che non va più si cerca un altro posto. Un lavoro che comincia senza un collo suo
   * decide di tutto ciò che trova in mano; uno già cominciato solo dei pezzi rimasti senza lavoro (ME-65, ME-66).
   */
  private load(isNew: boolean): void {
    const { job } = this
    if (!job) return
    const carries = CARRIES.includes(job.work.kind)
    if (isNew && carries && job.trips.length === 0) for (const one of this.jobs) one.trips = []
    for (const one of this.jobs) for (const trip of [...one.trips]) {
      if (this.stillGood(trip) && (isHeld(trip) || this.trips.length === 1 || this.reaches(trip))) continue
      const held = this.owners().of.get(trip) ?? [], at = one.trips.indexOf(trip), other = isHeld(trip) ? this.carry(one, held, trip) : null
      one.trips.splice(at, 1, ...(other ? [other] : []))
    }
    if (!carries) return
    const { loose } = this.owners()
    for (const product of new Set(loose.map((one) => one.product))) job.trips.push(this.carry(job, loose.filter((one) => one.product === product), null))
    const first = this.trips.length === 0 ? this.choose(job) : null
    if (first) job.trips.push(first)
  }
  /**
   * ME-58: appena il primo collo è in mano se ne prende un altro, se ha già il suo posto. Dello stesso lavoro, o di quelli subito dopo nella lista,
   * finché portano merce.
   */
  private another(): void {
    if (this.trips.length === 0 || this.trips.length >= BY_HAND || this.trips.some(({ take }) => take.length > 0)) return
    for (const job of this.jobs) {
      if (!CARRIES.includes(job.work.kind) || job.work.kind === 'putBack') return
      const list = job.list
      if (!job.begun && (job.work.kind === 'restock' || job.work.kind === 'restockProduct')) job.list = this.toFill(job.work)
      const trip = this.choose(job)
      job.list = list
      if (!trip || !this.reaches(trip)) continue
      job.trips.push(trip)
      return
    }
  }
  private reaches(trip: Trip): boolean {
    const [{ where }] = trip.take.length > 0 ? trip.take : trip.put, next = this.before(where)
    return next.length > 0 && this.roads().route(this.owner, next, this.who(), this.heading) !== null
  }
  private stillGood(trip: Trip): boolean {
    const { product, take, put } = trip, its = this.owners().of.get(trip) ?? []
    this.about = { trip, product }
    const good = put.length > 0
      // finché non li ha presi i clienti possono comprare: da un ripiano in sala ne basta uno (ME-51)
      && take.every(({ where, units }) => this.has(where) && this.there(where).product === product && this.there(where).units >= (this.onSale(where) ? 1 : units))
      && put.every(({ where, units }) => this.has(where) && (units <= sum(its.filter(({ home }) => home === where)) || this.takes(where, product) >= units))
    this.about = null
    return good
  }
  private has(where: Where): boolean { return isDock(where) || this.pieces.some(({ id }) => id === Number(where.split('.')[0])) }
  /** Quanti pezzi di quel prodotto entrano ancora in un posto, senza toccare ciò che è tenuto da parte per altri. */
  private takes(where: Where, product: CatalogId): number {
    const kept = this.others().filter((one) => one.where === where), there = this.there(where), units = there.units + sum(kept)
    const old = there.product ?? kept.at(0)?.product ?? product
    if (old !== product) return 0
    if (isDock(where)) return PRODUCTS[product].crate - units
    const { label } = this.shelf(where), { model } = this.pieceOf(where)
    // un cartellino cambiato ferma ciò che arriva, non ciò che torna
    return label === product || (label === null && !this.onSale(where)) ? fitsIn(model, product) - units : 0
  }
  /** Quanto manca a un ripiano per essere pieno del prodotto del suo cartellino; se ha ancora merce vecchia manca tutto (ME-50). */
  private lacks(where: Where): number {
    const { label, product, units } = this.shelf(where)
    return label === null ? 0 : fitsIn(this.pieceOf(where).model, label) - (product === label ? units : 0)
  }

  /** Dei pezzi in mano, di un prodotto solo: li si porta dove il lavoro dice, e ciò che non ci sta torna da dove è partito, l'ultimo preso per primo (ME-65, ME-66). */
  private carry(job: Job, held: readonly Held[], before: Trip | null): Trip {
    const [{ product }] = held, put: Part[] = []
    this.about = { trip: before, product }
    const offers = this.offers(job, held, before)
    this.about = null
    let left = sum(held)
    for (const { where, units } of [...offers, ...held.toReversed().map(({ home, units }) => ({ where: home, units }))]) {
      // lo stesso posto può tornare più avanti, con un numero più grande
      const there = put.find((part) => part.where === where), some = Math.min(left, units - (there?.units ?? 0))
      if (some <= 0) continue
      if (there) there.units += some
      else put.push({ where, units: some })
      left -= some
    }
    return { product, take: [], put }
  }
  private offers(job: Job, goods: readonly Held[], before: Trip | null): Part[] {
    const { work } = job, { kind } = work, [{ home, product }] = goods, units = sum(goods)
    const kept = (before?.put ?? []).map(({ where, units: some }) => ({ where, units: !this.has(where) ? 0 : Math.min(some, Math.max(0, sum(goods.filter((held) => held.home === where)), this.takes(where, product))) }))
    if (kind === 'store') {
      // ciò che viene da un modulo ci torna; il resto entra
      const inside = new Map<Where, number>(), fromDock = goods.filter((held) => isDock(held.home))
      for (const { where, units: some } of [...goods.filter((held) => !isDock(held.home) && !this.onSale(held.home)).map((held) => ({ where: held.home, units: held.units })), ...settle(this.after(), product, sum(fromDock), false).parts]) inside.set(where, (inside.get(where) ?? 0) + some)
      return [...kept, ...[...inside].map(([where, some]) => ({ where, units: some }))]
    }
    if (kind === 'takeBack') {
      // è da riportare solo ciò che viene da uno di quei ripiani: il resto prima torna dov'era, e poi si vedrà (ME-65)
      const its = goods.filter((held) => work.shelves.some((shelf) => held.home === `${work.furniture}.${shelf}`)), others = goods.filter((held) => !its.includes(held))
      return [...kept, ...others.map((held) => ({ where: held.home, units: held.units })), ...(its.length > 0 ? settle(this.after(), product, sum(its)).parts : [])]
    }
    if (kind !== 'restock' && kind !== 'restockProduct') return kept
    // un ordine nuovo guarda solo i ripiani che si sono scelti (ME-65). Se invece un ripiano è cambiato mentre ci andava, la porta in
    // qualunque altro di quel prodotto (ME-66); e se stava riportando indietro della merce vecchia, in un altro posto del retro (ME-51)
    const filling = before?.put.some(({ where }) => !isDock(where) && (!this.has(where) || this.onSale(where)) && !goods.some((held) => held.home === where)) ?? false
    const shelves = before ? (filling ? this.onShow() : []) : this.asked(job)
    const freeing = !isDock(home) && (!this.has(home) || this.onSale(home)) && (before ? !filling : this.asked(job).includes(home))
    return [...kept, ...this.spread(this.byNeed(shelves.filter((where) => this.shelf(where).label === product)), product, units), ...(freeing ? settle(this.after(), product, units).parts : [])]
  }
  /** I ripiani dell'incarico, se ci sono ancora e hanno un cartellino. «Rifornisci tutti» guarda un prodotto solo (ME-53). */
  private asked({ work, list }: Job): readonly Where[] {
    return list.filter((where) => this.has(where) && (work.kind === 'restockProduct' ? this.shelf(where).label === work.product : this.shelf(where).label !== null))
  }
  /** Tutti i ripiani in sala. */
  private onShow(): readonly Where[] {
    return this.pieces.filter(({ model, stage }) => stage === 'ready' && MODELS[model].room === 'S').flatMap(({ id, shelves }) => shelves.map((_, index) => `${id}.${index + 1}`))
  }
  /** Riempie dei ripiani uno dopo l'altro. */
  private spread(shelves: readonly Where[], product: CatalogId, units: number): Part[] {
    const parts: Part[] = []
    let left = units
    for (const where of shelves) {
      const some = this.has(where) && this.shelf(where).label === product ? Math.min(left, this.takes(where, product)) : 0
      if (some > 0) parts.push({ where, units: some })
      left -= Math.max(0, some)
    }
    return parts
  }

  /** Il prossimo collo da prendere, che abbia già il suo posto; `null` se non ce n'è nessuno. */
  private choose(job: Job): Trip | null {
    const { work } = job
    if (work.kind === 'store') {
      const spots = this.dock.flatMap((spot, index) => (spot ? [{ where: `d${index}`, ...spot }] : []))
      for (const product of new Set(spots.map((spot) => spot.product))) {
        // il prodotto del primo posto che ha dove andare; i suoi pezzi si prendono prima da dove ce n'è di meno (ME-46, ME-56)
        const its = spots.filter((spot) => spot.product === product).sort((a, b) => a.units - b.units)
        const { parts } = settle(this.after(), product, Math.min(PRODUCTS[product].crate, sum(its)), false)
        if (parts.length > 0) return { product, take: share(sum(parts), its), put: parts }
      }
      return null
    }
    if (work.kind === 'takeBack') return this.bring(this.nearest(work.shelves.map((shelf) => `${work.furniture}.${shelf}`).filter((where) => this.has(where))))
    if (work.kind !== 'restock' && work.kind !== 'restockProduct') return null
    const asked = this.asked(job).filter((where) => { const { label, product } = this.shelf(where); return label !== null && ((product !== null && product !== label) || this.takes(where, label) > 0) })
    for (const where of asked) {
      const { label } = this.shelf(where), old = this.there(where).product, product = label ?? '', sources = this.sources(product)
      if (sources.length === 0) continue
      if (old !== null && old !== product) {
        // portarne via solo una parte non servirebbe: un ripiano tiene un prodotto alla volta (ME-13)
        if (settle(this.after(), old, this.there(where).units).left > 0) continue
        return this.empty(old, [where, ...asked])
      }
      const shelves = asked.filter((one) => this.shelf(one).label === product)
      const put = this.spread(shelves, product, Math.min(PRODUCTS[product].crate, sum(sources)))
      return { product, take: share(sum(put), sources), put }
    }
    return null
  }
  /** Dei pezzi vecchi di un ripiano, quelli che ha ancora e quelli che gli sono già stati presi e sono in mano, quanti non troverebbero posto nel retro. */
  private outside(where: Where): number {
    const old = this.old(where)
    return old.length === 0 ? 0 : settle(this.after(), old[0].product, sum(old)).left
  }
  private old(where: Where): readonly { readonly product: CatalogId; readonly units: number }[] {
    const { label } = this.shelf(where), held = this.hands.filter(({ home, product }) => home === where && product !== label), there = this.there(where)
    return [...held, ...(there.product === null || there.product === label ? [] : [{ product: there.product, units: there.units }])]
  }
  /** ME-51: un collo, dai ripiani scelti al retro. Ciò che non trova posto resta dov'è. */
  private bring(shelves: readonly Where[]): Trip | null {
    for (const product of new Set(shelves.flatMap((where) => this.there(where).product ?? []))) {
      const from = shelves.map((where) => ({ where, ...this.there(where) })).filter((one) => one.product === product)
      const { parts } = settle(this.after(), product, Math.min(PRODUCTS[product].crate, sum(from)))
      if (parts.length > 0) return { product, take: share(sum(parts), from), put: parts }
    }
    return null
  }
  /** ME-50: prima di riempirli porta via i pezzi vecchi, dal primo ripiano e, se nel collo c'è ancora posto, dagli altri che ne hanno di uguali. */
  private empty(product: CatalogId, shelves: readonly Where[]): Trip {
    const from: { where: Where; units: number }[] = []
    for (const where of new Set(shelves)) {
      const { product: old, units } = this.there(where)
      if (old !== product || this.shelf(where).label === product || sum(from) >= PRODUCTS[product].crate) continue
      if (settle(this.after(), product, sum(from) + units).left === 0) from.push({ where, units })
    }
    const units = Math.min(PRODUCTS[product].crate, sum(from))
    return { product, take: share(units, from), put: settle(this.after(), product, units).parts }
  }
  /** ME-56: prima lo scarico, poi il magazzino, e lì prima i moduli che ora sono di un altro prodotto; poi dal posto con meno pezzi; poi dal più vicino. */
  private sources(product: CatalogId): readonly Part[] {
    // il settimo posto dello scarico non prende merce, ma le sue buste si vanno a prendere (ME-113)
    const places = [...this.board().map(({ where }) => where), ...this.dock.slice(6).map(() => 'd6')].map((where) => ({ where, ...this.there(where) })).filter((place) => place.product === product)
    const turn = ({ where }: Part): number => (isDock(where) ? 0 : ![null, product].includes(this.shelf(where).label) ? 1 : 2)
    return places.sort((a, b) => turn(a) - turn(b) || a.units - b.units || this.steps(a.where) - this.steps(b.where) || byShelf(a.where, b.where))
  }
  private steps(where: Where): number { return this.roads().steps(this.owner, this.before(where), this.who()) }
  /** Dal più vicino a chi parte, poi dal più in alto e più a sinistra. */
  private nearest(shelves: readonly Where[]): readonly Where[] {
    return [...shelves].sort((a, b) => this.steps(a) - this.steps(b) || this.row(a) - this.row(b) || byShelf(a, b))
  }
  /** Su che piano sta un ripiano, dall'alto: i cinque dietro ogni anta di un frigo sono uno sotto l'altro, gli altri sono tutti alla stessa altezza. */
  private row(where: Where): number { return MODELS[this.pieceOf(where).model].doors ? (Number(where.split('.')[1]) - 1) % 5 : 0 }
  /** ME-57: dal più vuoto in proporzione, contando ciò che c'è, anche se è merce vecchia; poi dal più vicino. Di due arredi pari, prima tutto quello comprato prima. */
  private byNeed(shelves: readonly Where[]): readonly Where[] {
    const full = (where: Where): number => { const { product, units } = this.there(where); return product === null ? 0 : units / fitsIn(this.pieceOf(where).model, product) }
    return [...shelves].sort((a, b) => full(a) - full(b) || this.steps(a) - this.steps(b) || this.pieceOf(a).id - this.pieceOf(b).id || this.row(a) - this.row(b) || byShelf(a, b))
  }

  // ------------------------------------------------------------ gli ordini del giocatore

  /** Lo stesso lavoro non entra due volte, e ne aspettano dieci al massimo; «Rimetti a posto» entra sempre (PA-128). Un pulsante che non esiste non c'è comunque. */
  whyNotWork(asked: OwnerWork): Reason | null {
    const work = tidy(asked), why = this.alone(asked)
    if (why?.code === 'impossible') return why
    if (this.jobs.some((job) => told(job.work) === told(work))) return { code: 'work.listed' }
    if (work.kind !== 'putBack' && this.jobs.length === 11) return { code: 'work.full' }
    return why
  }
  /** Se si può fare da solo: ciò che il lavoro in corso ha riservato è suo, e quindi qui è libero. */
  private alone(work: OwnerWork): Reason | null {
    const { jobs } = this
    this.jobs = []
    const why = this.reason(work)
    this.jobs = jobs
    return why
  }
  private reason(work: OwnerWork): Reason | null {
    switch (work.kind) {
      case 'putBack': return this.hands.length === 0 ? { code: 'putBack.nothing' } : null
      case 'store': {
        const held = this.hands.filter(({ home }) => isDock(home)), units = sum(this.dock.flatMap((spot) => spot ?? [])) + sum(held)
        if (units === 0) return { code: 'store.nothing' }
        const goods = [...held, ...this.dock.flatMap((spot) => spot ?? [])]
        return goods.some(({ product, units: some }) => settle(this.after(), product, some, false).parts.length > 0) ? null : this.noRoom(goods.map(({ product }) => product), units)
      }
      case 'build': {
        const piece = this.pieces.find(({ id }) => id === work.furniture)
        if (!piece) return { code: 'gone' }
        return piece.stage === 'parcel' ? null : { code: 'impossible' }
      }
      case 'takeBack': {
        const why = this.wrongShelves(work.furniture, work.shelves)
        if (why) return why
        // le buste di una cassa sono sue: non si tolgono (ME-112)
        if (isCheckout(this.get(work.furniture).model)) return { code: 'impossible' }
        const shelves = [...new Set(work.shelves.map((shelf) => `${work.furniture}.${shelf}`))], held = this.hands.filter(({ home }) => shelves.includes(home))
        const units = sum(shelves.map((where) => this.there(where))) + sum(held)
        if (units === 0) return { code: 'takeBack.nothing' }
        // si parla del primo dei ripiani scelti, ovunque sia lui; e di un ripiano, prima di ciò che ne ha già in mano
        const goods = shelves.toSorted(byShelf).flatMap((where) => [...held.filter(({ home }) => home === where).map(({ product }) => product), ...[this.there(where).product ?? []].flat()])
        return goods.some((product) => settle(this.after(), product, 1).parts.length > 0) ? null : this.noRoom(goods, units)
      }
      case 'restock': case 'restockProduct': {
        if (work.kind === 'restock') { const why = this.wrongShelves(work.furniture, work.shelves); if (why) return why } else if (!(work.product in PRODUCTS)) return { code: 'impossible' }
        if (this.labelled(work).length === 0) return { code: 'impossible' }
        const list = this.toFill(work)
        if (list.length === 0) return { code: 'restock.full' }
        // la merce c'è: ma se su un ripiano ci sono ancora pezzi vecchi, prima devono avere dove andare (ME-50, ME-51)
        const product = (where: Where): CatalogId => this.shelf(where).label ?? ''
        const ready = list.filter((where) => this.sources(product(where)).length > 0 || this.hands.some((held) => held.product === product(where)))
        const stuck = ready.filter((where) => this.outside(where) > 0)
        if (ready.length > stuck.length) return null
        if (stuck.length > 0) return this.noRoom(stuck.map((where) => this.old(where)[0].product), this.outside(stuck[0]))
        // come nell'avviso: la prima consegna che ne porta aspetta sul camion, o ha un'ora (ME-35, SC-131)
        const next = this.deliveries.find(({ goods }) => goods.some((one) => one.product === product(list[0])))
        return next?.here ? { code: 'restock.aboard', product: product(list[0]) } : { code: 'restock.nothing', product: product(list[0]), ...(next ? { arrives: next.arrives } : {}) }
      }
      case 'serve': return { code: 'impossible' }
    }
  }
  /** ME-102: se nel retro nessuno scaffale montato è fatto per uno di quei prodotti si legge quale serve, e altrimenti che manca il posto. */
  private noRoom(products: readonly CatalogId[], units: number): Reason {
    const racks = this.pieces.filter(({ model, stage }) => stage === 'ready' && MODELS[model].room !== 'S')
    const product = products.find((one) => racks.every(({ model }) => fitsIn(model, one) === 0))
    return product === undefined ? { code: 'takeBack.noRoom', units } : { code: 'rack.needed', product, keeps: PRODUCTS[product].keeps }
  }
  private wrongShelves(id: Id, shelves: readonly number[]): Reason | null {
    const piece = this.pieces.find((one) => one.id === id)
    if (!piece) return { code: 'gone' }
    if (piece.stage !== 'ready') return { code: 'notReady', furniture: named(piece) }
    const wrong = MODELS[piece.model].room !== 'S' || shelves.length === 0 || shelves.some((shelf) => !Number.isInteger(shelf) || shelf < 1 || shelf > MODELS[piece.model].shelves)
    return wrong ? { code: 'impossible' } : null
  }
  /** I ripiani scelti che hanno un cartellino. */
  private labelled(work: OwnerWork): readonly Where[] {
    const chosen = work.kind === 'restock' ? [...new Set(work.shelves.map((shelf) => `${work.furniture}.${shelf}`))] : this.onShow()
    return chosen.filter((where) => (work.kind === 'restockProduct' ? this.shelf(where).label === work.product : this.shelf(where).label !== null))
  }
  /** ME-54: i ripiani a cui manca qualcosa quando si dà l'ordine. */
  private toFill(work: OwnerWork): Where[] { return [...this.byNeed(this.labelled(work).filter((where) => this.lacks(where) > 0))] }

  work(asked: OwnerWork): void {
    const { job } = this, work = tidy(asked), added: Job = { work, list: [], trips: [], begun: false }, { of } = this.owners(), shared = this.isShared()
    // «Rimetti a posto» non aspetta, e chi stava portando quella merce esce: tutti e due, se i colli erano di due lavori. Chi la riporta solo dov'era no
    const carries = ({ trips }: Job): boolean => trips.some((trip) => isHeld(trip) && !(of.get(trip) ?? []).some(({ home }) => home === trip.put[0].where))
    this.jobs = work.kind === 'putBack' ? [added, ...this.jobs.filter((one) => !carries(one))] : [...this.jobs, added]
    this.goal = null
    this.turns(job, shared)
  }
  /** Il lavoro in quel posto della lista va davanti a un altro, o in fondo con `null`. */
  sort(which: number, before: number | null): void {
    const { job, jobs } = this, shared = this.isShared(), moved = jobs[which], other = before === null ? undefined : jobs[before]
    if (moved === other) return
    this.jobs = jobs.filter((one) => one !== moved)
    this.jobs.splice(other ? this.jobs.indexOf(other) : this.jobs.length, 0, moved)
    this.turns(job, shared)
  }
  drop(which: number): void {
    const { job } = this, shared = this.isShared()
    this.jobs = this.jobs.filter((_, index) => index !== which)
    this.turns(job, shared)
  }
  /** Se uno dei colli è di un lavoro che aspetta. */
  private isShared(): boolean { return this.jobs.slice(1).some(({ trips }) => trips.length > 0) }
  /**
   * Se il primo della lista è un altro, quello di prima si interrompe: ciò che non aveva ancora preso non è più suo, e i colli in mano restano, ognuno
   * con il suo posto (PA-33, ME-65, PA-129). Se è lo stesso, ma un collo era di un altro lavoro, quello può essere uscito, o aver cambiato posto.
   */
  private turns(before: Job | null, shared: boolean): void {
    if (this.job === before) {
      if (shared) this.changed()
      return
    }
    for (const job of this.jobs) job.trips = job.trips.flatMap((trip) => this.onlyHeld(trip))
    this.ordered(true)
  }
  private onlyHeld(trip: Trip): Trip[] {
    const put = share(sum(trip.put) - sum(trip.take), trip.put)
    return put.length > 0 ? [{ product: trip.product, take: [], put }] : []
  }
  /** SC-38: su una casella occupata va alla libera più vicina, contata in righe più colonne, della stessa stanza, o fuori se il clic era fuori. */
  private near(cell: Cell): readonly Cell[] {
    const room = (one: Cell): string => (indoors(one) ? letter(one) : 'fuori'), all: Cell[] = []
    for (let row = 1; row <= 20; row++) for (let col = -47; col <= 72; col++) all.push([col, row])
    const full = new Set(this.pieces.filter(({ stage }) => stage !== 'ghost').flatMap(({ model, spot }) => cellsOf(model, spot).map(String)))
    const free = all.filter((one) => letter(one) !== '' && WALKS.squad.includes(letter(one)) && !full.has(String(one)) && room(one) === room(cell))
    const far = ([col, row]: Cell): number => Math.abs(col - cell[0]) + Math.abs(row - cell[1]), least = Math.min(...free.map(far))
    return free.filter((one) => far(one) === least)
  }
  /** Fra due ugualmente vicine al clic, quella a cui ci mette meno: lo si decide subito, e poi va lì. */
  private end(cell: Cell): Cell | null { return this.roads().end(this.owner, this.near(cell), this.who()) }
  whyNotGo(cell: Cell): Reason | null { return this.end(cell) ? null : { code: 'walk.noWay' } }
  go(cell: Cell): void {
    this.jobs = []
    this.goal = this.end(cell)
    this.ordered()
  }
  stop(): void {
    this.jobs = []
    this.goal = null
    this.ordered()
  }
  /** Smette subito, anche a metà di un gesto: di un montaggio resta il lavoro fatto, il resto si rifà (PA-32, PA-33, CO-62, ME-04). */
  private interrupt(): void {
    const { gesture } = this
    if (!gesture) return
    if (gesture.kind === 'build') this.built.set(gesture.id, (this.built.get(gesture.id) ?? 0) + this.now - this.since)
    this.stand(true)
  }
  /** Un ordine nuovo: smette subito, e prima di partire si riserva (ME-06). Se cammina finisce il passo e riparte come da fermo. */
  private ordered(isNew = false): void {
    if (this.from) this.afresh = true
    this.interrupt()
    this.thinkAgain(isNew)
    this.unload()
  }

  // ------------------------------------------------------------ quando qualcosa cambia sotto

  override buy(id: Id, model: CatalogId, spot: Spot, ready = false): Written {
    const piece = super.buy(id, model, spot, ready)
    this.planChanged()
    return piece
  }
  override move(id: Id, spot: Spot): void { super.move(id, spot); this.planChanged() }
  /** Un oggetto venduto porta via i lavori che lo aspettavano (PA-129). */
  protected override gone({ id, model }: Written, now: (shelf: number, units: number) => readonly Part[]): void {
    this.jobs = this.jobs.filter(({ work }, index) => index === 0 || !('furniture' in work) || work.furniture !== id)
    // ciò che andava a prendere in un suo modulo è finito altrove, ed è ancora suo (ME-06); da un suo ripiano non ha più niente da togliere
    const isIn = ({ where }: Part): boolean => where.startsWith(`${id}.`)
    for (const job of this.jobs) job.trips = job.trips.flatMap((trip) => {
      if (!trip.take.some(isIn)) return [trip]
      if (MODELS[model].room === 'S') return this.onlyHeld(trip)
      const take = trip.take.flatMap((part) => (isIn(part) ? now(Number(part.where.split('.')[1]), part.units) : [part]))
      return [{ ...trip, take: take.reduce<Part[]>((all, part) => { const same = all.find(({ where }) => where === part.where); if (same) same.units += part.units; else all.push({ ...part }); return all }, []) }]
    })
  }
  private planChanged(): void {
    this.map = null
    this.pushOwner()
    this.changed()
  }
  protected override pushOwner(): void {
    this.map = null
    const before = this.owner
    super.pushOwner()
    if (has([before], this.owner)) return
    // è già arrivato, ma per un terzo di secondo vero fa quel passo; poi decide da capo (CO-124)
    const { from } = this
    this.interrupt()
    this.from = from ?? before
    this.until = this.now + 333
    this.afresh = true
  }
  /** ME-66, CO-64: chi lavora ci ripensa. */
  protected override changed(): void {
    this.unload()
    this.thinkAgain()
  }
  /** Se deve fare ciò che sta già facendo non smette; se no lo lascia, e fra un attimo comincia altro. Chi cammina finisce il passo. */
  private thinkAgain(isNew = false): void {
    const next = this.upNow(isNew)
    if (this.from) return
    if (next && 'does' in next && same(this.gesture, next.does)) return
    this.interrupt()
    this.until = next ? this.now : null
  }
  /** Un cliente compra dei pezzi da un ripiano. */
  sold(where: Where, units: number): void {
    const { product } = this.there(where)
    if (product === null) throw new Error(`in ${where} non c’è niente`)
    this.change(where, product, 0 - units)
    this.changed()
  }
}
