// La stessa partita giocata due volte: dalle regole e dal quaderno scritto a mano (by-hand-work.ts). Ogni mossa la fanno tutti e due, con la
// stessa risposta; e a ogni istante che si guarda sono uguali soldi, ripiani, moduli, scarico, camion, mani, passi, gesti e viaggi.
import assert from 'node:assert/strict'
import { advance, apply, check, fingerprint, pack, unpack, type State } from '../../src/rules'
import { whyNotPlay } from '../../src/rules/possible'
import { beside } from '../../src/rules/beside'
import { applyDev } from '../../src/rules/commands/dev'
import { watch } from '../../src/rules/notices/watch'
import { ownerOf } from '../../src/rules/people/owner'
import { enter } from '../../src/rules/people/people'
import type { Stay } from '../../src/rules/state'
import { setWake } from '../../src/rules/time/wakes'
import { cellFrom, cellNumber, lot, type CatalogId, type Facing, type Id } from '../../src/shared/basics'
import type { Command, OrderLine, OwnerWork } from '../../src/shared/commands'
import type { Reason, Reply } from '../../src/shared/reasons'
import { BAGS, CHECKOUT, MODELS, PRODUCTS, type Cell, type Spot } from './by-hand'
import { dayOf, sum, type Part } from './by-hand-goods'
import { Workbook, told } from './by-hand-work'
import { buyFrom } from './errands'
import { clock, newShop } from './shop'
import { openedBefore, soldBefore } from './stock'

/** I marciapiedi, il vialetto e i quattro posti auto (CO-07) hanno i primi 52 numeri. */
const YARD = 52
export const cellIn = (cell: number): Cell => { const { col, row } = cellFrom(cell); return [col - 48, row - 66] }
export const whereIs = (stay: Stay): string => (stay.at === 'atDock' ? `d${stay.crate}` : `${stay.furniture}.${stay.shelf}`)
const list = (parts: readonly { readonly place: Stay; readonly units: number }[]): string => parts.map(({ place, units }) => `${whereIs(place)} ${units}`).join(' + ')
const written = (parts: readonly Part[]): string => parts.map(({ where, units }) => `${where} ${units}`).join(' + ')
export const placed = ([col, row, facing]: Spot): { col: number; row: number; floor: number; facing: Facing } => ({ ...lot(col, row), facing })
const reopened = (state: State): State => unpack(JSON.parse(JSON.stringify(pack(state))) as ReturnType<typeof pack>)

/** Un cliente, fermo sul marciapiede dove nessun arredo lo sposta, prende dei pezzi; nello stesso istante si rifanno gli avvisi, come quando il tempo passa. */
function bought(state: State, id: Id, shelf: number, product: CatalogId, units: number): void {
  if (!state.people.some(({ kind }) => kind === 'customer')) {
    const customer = enter(state, { kind: 'customer', look: 1, wardrobe: 1, cell: cellNumber(lot(3, 20)), facing: 0 })
    setWake(state, 'person', customer, state.now + 100_000_000)
  }
  buyFrom(state, id, shelf, product, units)
  if (beside(state).watchNow) watch(state)
}

/** Ciò che si confronta, letto dalle regole. */
function seen(state: State): Record<string, unknown> {
  const owner = ownerOf(state), { gesture } = owner
  return {
    now: state.now, balance: state.money.balance,
    pieces: state.furniture.slice(YARD).map(({ id, model, number, state: stage, place, shelves, built }) => ({
      id, model, number, stage, spot: [...cellIn((place.row - 1) * 120 + place.col - 1), place.facing], built, shelves: shelves.map(({ label, product, units }) => `${label} ${product} ${units}`),
    })),
    dock: state.dock.map((spot) => spot && `${spot.units} ${spot.product}`),
    deliveries: state.deliveries.map(({ orderId, arrives, wake, goods }) => ({ order: orderId, arrives, here: wake === null, goods: goods.map(({ product, units }) => `${units} ${product}`) })),
    owner: cellIn(owner.cell).join(','), from: owner.from === null ? null : cellIn(owner.from).join(','), until: owner.wake,
    hands: owner.goods.map(({ product, units, home }) => `${units} ${product} da ${home ? whereIs(home) : 'niente'}`),
    // chi serve o fa la spesa ha altri gesti: nel quaderno non ci sono, e qui si vedrebbe subito la differenza
    gesture: gesture && (gesture.kind === 'build' ? `build ${gesture.furniture}` : 'parts' in gesture ? `${gesture.kind} ${gesture.product} ${list(gesture.parts)}` : gesture.kind),
    works: state.tasks.map(({ work }) => told(work)), trips: state.tasks.map(({ trips }) => trips.map(({ product, take, put }) => `${product}: ${list(take)} -> ${list(put)}`)),
    toFill: state.tasks.map(({ toFill }) => toFill?.map(whereIs) ?? []),
  }
}
/** La stessa cosa, letta dal quaderno. */
function read(book: Workbook): Record<string, unknown> {
  const { gesture, from } = book
  return {
    now: book.now, balance: book.balance,
    pieces: book.pieces.map(({ id, model, number, stage, spot, shelves }) => ({
      id, model, number, stage, spot: [...spot], built: book.built.get(id) ?? 0, shelves: shelves.map(({ label, product, units }) => `${label} ${product} ${units}`),
    })),
    dock: book.dock.map((spot) => spot && `${spot.units} ${spot.product}`),
    deliveries: book.deliveries.map(({ order, arrives, here, goods }) => ({ order, arrives, here, goods: goods.map(({ product, units }) => `${units} ${product}`) })),
    owner: book.owner.join(','), from: from && from.join(','), until: book.until,
    hands: book.hands.map(({ product, units, home }) => `${units} ${product} da ${home}`),
    gesture: gesture && (gesture.kind === 'build' ? `build ${gesture.id}` : `${gesture.kind} ${gesture.product} ${written(gesture.parts)}`),
    works: book.jobs.map(({ work }) => told(work)), trips: book.jobs.map(({ trips }) => trips.map(({ product, take, put }) => `${product}: ${written(take)} -> ${written(put)}`)),
    toFill: book.jobs.map(({ list: shelves }) => shelves),
  }
}

/** Una riga del registro (SO-29). `about` è `null` per la merce messa dal comando delle partite pronte. */
interface Row {
  readonly at: number; readonly kind: 'goods' | 'furniture' | 'resale'; readonly about: Id | CatalogId | null
  readonly amount: number; readonly profit: number; readonly after: number; readonly lines: readonly { readonly product: CatalogId; readonly units: number; readonly price: number }[]
}
/** Ciò che sta su un ripiano, o in un modulo, di un arredo già montato. */
export type Load = readonly { readonly product: CatalogId; readonly units: number }[]

export class TwoGames {
  /** La partita delle regole: ogni tanto si chiude e si riapre. */
  state: State
  readonly book: Workbook
  /** Quante volte è successa ogni cosa: una prova che non fa niente passerebbe sempre. */
  readonly tally: Record<string, number> = {}
  /** Tutto ciò che si è fatto, una riga per mossa: se le due partite si dividono si legge qui. */
  readonly diary: string[] = []
  /** La stessa partita delle regole, che non si chiude mai. */
  private readonly open: State
  /** Il registro com'è nel quaderno. */
  private readonly ledger: Row[] = []

  /** Una partita nuova con tanti soldi in più, oppure una copia di un'altra, che poi va avanti per conto suo. */
  constructor(readonly name: string, from: number | TwoGames = 1, more = 5_000_000) {
    if (from instanceof TwoGames) {
      [this.state, this.open] = [reopened(from.state), reopened(from.open)]
      this.book = from.book.copy()
      this.diary.push(...from.diary)
      this.ledger.push(...from.ledger)
      return
    }
    [this.state, this.open] = [newShop({ seed: from }), newShop({ seed: from })]
    // un negozio che ha già aperto e venduto di tutto: così un ripiano senza merce è «finito», e ne parla la campana (SC-131)
    for (const state of [this.state, this.open]) { openedBefore(state); soldBefore(state, ...Object.keys(PRODUCTS)) }
    this.each((state) => applyDev(state, { do: 'dev.money', more }))
    this.book = new Workbook(150_000 + more)
    this.same()
  }

  readonly count = (what: string): void => { this.tally[what] = (this.tally[what] ?? 0) + 1 }
  where(): string { return `${this.name}, ${clock(this.state.now)}\n${this.diary.slice(-14).join('\n')}` }
  private note(what: string): void { this.diary.push(`${this.state.now / 1_000}: ${what}`) }
  /** Lo fanno la partita che si riapre e quella che resta aperta, con la stessa risposta. */
  private each(act: (state: State) => Reply): Reply {
    const reply = act(this.state)
    assert.deepEqual(act(this.open), reply, 'la partita riaperta e quella rimasta aperta rispondono uguale')
    return reply
  }
  /** Un comando alle regole, con la risposta che dà il quaderno; se si può, lo fa anche lui. Dice perché no. */
  private both(what: string, command: Command, why: Reason | null, then: (made: Id) => void): Reason | null {
    this.note(what)
    const reply = this.each((state) => apply(state, command))
    assert.deepEqual(reply.ok ? null : reply.why, why, this.where())
    this.count(why ? why.code : what.split(' ')[0])
    if (reply.ok) then(reply.made ?? 0)
    this.same()
    return why
  }

  /** Si è appena pagato, o incassato. Sull'utile pesa solo il trasporto: la merce quando si vende, gli arredi mai (SO-17). */
  private paid(kind: Row['kind'], about: Row['about'], amount: number, transport = 0, lines: Row['lines'] = []): void {
    this.ledger.push({ at: this.book.now, kind, about, amount, profit: 0 - transport, after: this.book.balance, lines })
  }

  // ------------------------------------------------------------ le mosse

  work(work: OwnerWork): Reason | null {
    const { book } = this
    return this.both(`${work.kind} (${told(work)})`, { do: 'owner.work', work }, book.whyNotWork(work), () => { book.work(work) })
  }
  go(to: Cell): Reason | null { return this.both(`cammina verso ${to.join(',')}`, { do: 'owner.go', to: lot(...to) }, this.book.whyNotGo(to), () => { this.book.go(to) }) }
  /** Una mossa che non fa niente: dopo ogni mossa si rifanno gli avvisi, senza aspettare il minuto (regole.md, 10). */
  look(): void { this.each((state) => apply(state, { do: 'notice.read', notices: [] })) }
  /** Un lavoro della lista va davanti a un altro, o in fondo; si dice il posto, da 0. */
  sort(which: number, before: number | null): void {
    const { state: { tasks }, book } = this
    this.both(`riordina: il ${which} davanti al ${before}`, { do: 'owner.sort', task: tasks[which].id, before: before === null ? null : tasks[before].id }, null, () => { book.sort(which, before) })
  }
  /** Un lavoro, e subito: passa davanti a tutti. */
  workNow(work: OwnerWork): void {
    assert.equal(this.work(work), null, this.where())
    if (this.book.jobs.length > 1) this.sort(this.book.jobs.length - 1, 0)
  }
  drop(which: number): void { this.both(`toglie il ${which}`, { do: 'owner.drop', task: this.state.tasks[which].id }, null, () => { this.book.drop(which) }) }
  stop(): void { this.both('fermati', { do: 'owner.stop' }, null, () => { this.book.stop() }) }

  /** Dei colli; `cost` è il totale letto sul tablet, se non è quello giusto. */
  order(lines: readonly OrderLine[], cost = this.book.cost(lines.filter(({ product }) => product in PRODUCTS))): Reason | null {
    const { book } = this, what = lines.map(({ product, crates }) => `${crates} ${product}`).join(', ')
    return this.both(`ordina ${what}`, { do: 'goods.order', lines, cost }, book.whyNotOrder(lines, cost), (made) => {
      book.order(made, lines)
      this.paid('goods', made, 0 - cost, 150 + 50 * lines.reduce((all, { crates }) => all + crates, 0), lines.map(({ product, crates }) => ({ product, units: crates * PRODUCTS[product].crate, price: PRODUCTS[product].cost })))
    })
  }
  label(id: Id, shelves: readonly number[], product: CatalogId | null): Reason | null {
    const { book } = this
    return this.both(`assegna ${product} a ${id}.${shelves.join(',')}`, { do: 'shelf.assign', furniture: id, shelves, product }, book.whyNotLabel(id, shelves, product), () => { book.label(id, shelves, product) })
  }
  buy(model: CatalogId, spot: Spot): Reason | null {
    const { book } = this, { price } = MODELS[model]
    return this.both(`compra ${model} in ${spot.join(' ')}`, { do: 'furniture.buy', model, place: placed(spot), cost: price }, book.why(model, spot), (made) => {
      book.buy(made, model, spot)
      this.paid('furniture', model, 0 - price)
    })
  }
  move(id: Id, spot: Spot): Reason | null {
    const { book } = this, { model } = book.get(id)
    return this.both(`sposta ${model} ${id} in ${spot.join(' ')}`, { do: 'furniture.move', furniture: id, place: placed(spot) }, book.why(model, spot, id), () => { book.move(id, spot) })
  }
  sell(id: Id): Reason | null {
    const { book } = this, { model } = book.get(id), { resale } = MODELS[model]
    return this.both(`vendi ${model} ${id}`, { do: 'furniture.sell', furniture: id, value: resale }, book.whyNotSell(id), () => {
      book.sell(id)
      this.paid('resale', model, resale)
    })
  }

  /** Un arredo già montato, con della merce: il comando delle partite pronte. Dà il suo numero, o `null` se lì non si può. */
  stock(model: CatalogId, spot: Spot, load: Load = []): Id | null {
    const { book } = this, { price, room } = MODELS[model], cost = load.reduce((total, { product, units }) => total + units * PRODUCTS[product].cost, 0)
    // la merce passa un attimo dallo scarico e dalle mani: questo comando di prova la mette solo se sono liberi e il camion è vuoto
    const isBusy = !book.dock.includes(null) || book.hands.length > 0 || book.job !== null || book.deliveries.some(({ here }) => here)
    if (isBusy || book.balance < price + cost || book.why(model, spot) !== null) return null
    this.note(`mette ${model} in ${spot.join(' ')} con ${load.map(({ product, units }) => `${units} ${product}`).join(', ')}`)
    const reply = this.each((state) => applyDev(state, { do: 'dev.furniture', model, place: placed(spot), goods: load }))
    assert.ok(reply.ok, `${this.where()}: ${JSON.stringify(reply)}`)
    const id = reply.made ?? 0, piece = book.buy(id, model, spot, true)
    this.paid('furniture', model, 0 - price)
    load.forEach(({ product, units }, index) => {
      piece.shelves[index] = { label: model === CHECKOUT ? BAGS : room === 'S' ? product : null, product: units > 0 ? product : null, units }
      if (units === 0) return
      book.bought[product] = (book.bought[product] ?? 0) + units
      book.balance -= units * PRODUCTS[product].cost
      this.paid('goods', null, 0 - units * PRODUCTS[product].cost, 0, [{ product, units, price: PRODUCTS[product].cost }])
    })
    this.count('mette')
    this.same()
    return id
  }
  /** Un cliente prende dei pezzi da un ripiano, mentre il proprietario fa altro. */
  customer(id: Id, shelf: number, units: number): void {
    const { product } = this.book.there(`${id}.${shelf}`)
    if (product === null) throw new Error(`in ${id}.${shelf} non c’è niente da comprare`)
    this.note(`un cliente prende ${units} ${product} da ${id}.${shelf}`)
    this.each((state) => { bought(state, id, shelf, product, units); return { ok: true } })
    this.book.sold(`${id}.${shelf}`, units)
    this.count('comprati')
    this.same()
  }

  /** Passa il tempo, a pezzi lunghi quanto dice `step`: dopo ognuno le due partite sono uguali. */
  pass(time: number, step: () => number = () => 1_000): void {
    const { book } = this, end = book.now + time
    this.note(`passano ${time / 1_000} minuti`)
    this.count('aspetta')
    while (book.now < end) {
      const some = Math.min(end - book.now, step()), before = book.deliveries.filter(({ here }) => !here).length
      this.each((state) => { advance(state, state.now + some); return { ok: true } })
      book.wait(some)
      if (book.deliveries.filter(({ here }) => !here).length < before) this.count('consegne')
      this.same()
    }
  }

  /** Va avanti finché il proprietario non ha più niente da fare; dice quanto ci ha messo. */
  finish(step = 5_000, most = 600_000): number {
    const start = this.book.now
    while (this.book.job !== null || this.book.from !== null) {
      assert.ok(this.book.now - start < most, `${this.where()}\ndopo ${most / 1_000} minuti non ha ancora finito`)
      this.pass(step, () => step)
    }
    return this.book.now - start
  }

  /** Chiusa e riaperta è identica, voce per voce; e si continua da lì. */
  reopen(): void {
    const { book } = this, { gesture, from, hands, deliveries, built } = book
    this.note('salva e riapre')
    const again = reopened(this.state)
    assert.deepEqual(again, this.state, this.where())
    this.state = again
    this.count('riaperta')
    if (hands.length > 0) this.count('riaperta con la merce in mano')
    if (from) this.count('riaperta a metà di un passo')
    if (gesture) this.count(gesture.kind === 'build' ? 'riaperta mentre monta' : 'riaperta a metà di un gesto')
    if (built.size > 0) this.count('riaperta con un montaggio a metà')
    if (deliveries.some(({ here }) => here)) this.count('riaperta con il camion pieno')
  }
  /** Alla fine: tutti i controlli, e la partita chiusa e riaperta tante volte è identica a quella mai chiusa, anche andando avanti. */
  end(): void {
    assert.deepEqual(check(this.state), [], this.where())
    this.accounts()
    this.reopen()
    this.pass(600_000, () => 600_000)
    assert.equal(fingerprint(this.state), fingerprint(this.open), `${this.where()}\nla partita riaperta non è più quella che è rimasta aperta`)
  }

  /** SO-29, SO-34: riga per riga gli ultimi sette giorni e oggi; di ogni giorno il totale di ogni voce, e quanto è costato il trasporto. */
  private accounts(): void {
    const { state: { now, money }, ledger } = this, recent = ledger.filter(({ at }) => dayOf(at) >= dayOf(now) - 7), says = `${this.where()}\nil registro non dice ciò che si è pagato`
    assert.deepEqual(money.rows.map(({ at, kind, about, amount, profit, after, lines }, index) => ({ at, kind, about: recent.at(index)?.about === null ? null : about, amount, profit, after, lines })), recent, says)
    assert.deepEqual(money.days.map(({ day, kinds, profit }) => [day, kinds.map(({ kind, amount }) => `${kind} ${amount}`).sort(), profit]), money.days.map((_, index) => {
      const rows = ledger.filter(({ at }) => dayOf(at) === index + 1), kinds = [...new Set(rows.map(({ kind }) => kind))]
      return [index + 1, kinds.map((kind) => `${kind} ${rows.reduce((total, row) => total + (row.kind === kind ? row.amount : 0), 0)}`).sort(), { income: 0, goods: 0, bags: 0, transport: rows.reduce((total, row) => total + row.profit, 0) }]
    }), says)
  }

  // ------------------------------------------------------------ sono uguali?

  same(): void {
    const { state, book } = this
    assert.deepEqual(seen(state), read(book), this.where())
    this.conserved()
    // PA-119: prima di aprire e di salvare si guarda se una partita può andare avanti. Una vera va avanti sempre, qualunque cosa stia succedendo
    assert.equal(whyNotPlay(state), null, `${this.where()}\nquesta partita non si potrebbe più riaprire`)
    if (book.hands.length > 0) this.count('in mano')
    const held = book.trips.filter(({ take, put }) => sum(put) > sum(take))
    if (held.length > 1) this.count(new Set(held.map(({ product }) => product)).size > 1 ? 'due colli diversi' : 'due colli uguali')
    if (book.jobs.slice(1).some(({ trips }) => trips.length > 0)) this.count('un collo di un altro lavoro')
    if (book.deliveries.some(({ here }) => here)) this.count('sul camion')
  }
  /** I pezzi non nascono e non spariscono, contati dallo stato nudo: quelli pagati sono in viaggio, nel retro, in mano, sui ripiani o dai clienti. I soldi, dai conti dei giorni. */
  private conserved(): void {
    const { state: { deliveries, dock, furniture, people, money }, book } = this, all: Record<CatalogId, number> = {}
    const add = ({ product, units }: { readonly product: CatalogId | null; readonly units: number }): void => { if (product !== null && units !== 0) all[product] = (all[product] ?? 0) + units }
    for (const { goods } of [...deliveries, ...people]) goods.forEach(add)
    for (const spot of dock) if (spot) add(spot)
    for (const { shelves } of furniture) shelves.forEach(add)
    assert.deepEqual(all, { ...book.bought }, `${this.where()}\nquesti pezzi non sono quelli che si sono pagati`)
    assert.equal(money.days.flatMap(({ kinds }) => kinds).reduce((total, { amount }) => total + amount, money.start), money.balance, `${this.where()}\ni conti dei giorni non portano al saldo`)
  }
}
