// I giocatori finti delle prime settimane (docs/tecnica/partite-automatiche.md, 3): un esperto, uno normale e uno tranquillo, che giocano con i
// comandi del gioco e guardano solo ciò che vedrebbe una persona. Ciò che arriva dopo la fase 1 (portacestini, frutta, dipendente) non c'è ancora.
import { NOT_SOLD_YET, PRODUCTS, getFurniture, getProduct } from '../../src/catalog'
import { advance, apply, check, createGame, readPage, skippingTo, type State } from '../../src/rules'
import { ownerOf } from '../../src/rules/people/owner'
import type { FurnitureState, ShelfState, VisitState } from '../../src/rules/state'
import { lot, type CatalogId, type Cents, type Facing, type Id } from '../../src/shared/basics'
import type { Keeps } from '../../src/shared/catalog'
import type { Command, OrderLine, OwnerWork } from '../../src/shared/commands'
import type { CartPage } from '../../src/shared/pages/cart'
import { MARTA } from './shop'

/** Come gioca: la tabella del paragrafo 3. I soldi in euro, il tempo in minuti; `reserve` e `goods` sono ciò che tiene da parte, più la merce di tanti giorni. */
interface Style {
  readonly before: number; readonly shelves: number; readonly first: readonly CatalogId[]; readonly pause: number; readonly orders: readonly number[]
  readonly buys: number; readonly reserve: number; readonly goods: number; readonly rackFirst: boolean
}
export const STYLES = {
  expert: { before: 3, shelves: 3, first: ['rice', 'spaghetti', 'penne'], pause: 1, orders: [600, 720, 840, 960], buys: 0.95, reserve: 40, goods: 0.3, rackFirst: false },
  normal: { before: 2, shelves: 3, first: ['spaghetti', 'rice', 'penne'], pause: 2, orders: [600, 780, 960], buys: 0.8, reserve: 60, goods: 0.4, rackFirst: false },
  calm: { before: 2, shelves: 4, first: ['spaghetti', 'penne', 'rice'], pause: 4, orders: [780], buys: 0.5, reserve: 100, goods: 1, rackFirst: true },
} as const satisfies Record<string, Style>

const MINUTE = 1_000, DAY = 1_440, CLOSES = 1_200, BAGS = 'paper-bags', TILL = 'checkout-compact', SHELF = 'wall-shelf-small', RACK = 'storage-rack-small', FRIDGE = 'fridge-single-door'
/** Dove mette le cose, con le caselle del lotto: la cassa vicino all'ingresso, gli scaffali lungo la parete in fondo, il deposito nel retro. */
const WALL = Array.from({ length: 11 }, (_, i): Spot => [12 - i, 2, 2])
const SPOTS: Readonly<Record<string, readonly Spot[]>> = { [TILL]: [[9, 9, 1]], [RACK]: [[20, 2, 3], [20, 3, 3], [20, 4, 3], [20, 5, 3], [18, 2, 2], [17, 2, 2]], [SHELF]: WALL, [FRIDGE]: WALL }
type Spot = readonly [col: number, row: number, facing: Facing]
const euros = (much: number): Cents => much * 100
const sum = (all: readonly number[]): number => all.reduce((total, one) => total + one, 0)

/** Un ripiano, e il prodotto che il giocatore gli ha dato. */
interface Held { readonly in: Id; readonly shelf: number; readonly product: CatalogId }
/** Com'è andata: in che giorno ha comprato ogni cosa (0: prima di aprire), l'utile di ogni giorno in euro, gli scontrini, e che cosa non torna nella partita. */
export interface Played { readonly days: { second?: number; third?: number; fridge?: number; rack?: number }; readonly profit: readonly number[]; readonly receipts: readonly number[]; readonly wrong: readonly string[] }

export function play(style: Style, seed: number, days: number): Played {
  const state: State = createGame({ ...MARTA, seed }), held: Held[] = [], bought: Played['days'] = {}
  const minute = (): number => Math.floor(state.now / MINUTE), day = (): number => Math.floor(minute() / DAY) + 1, hour = (): number => minute() % DAY
  const at = (id: Id): FurnitureState => { const one = state.furniture.find((furniture) => furniture.id === id); if (!one) throw new Error(`manca l’arredo ${id}`); return one }
  const send = (command: Command): number | null => { const reply = apply(state, command); return reply.ok ? (reply.made ?? 0) : null }
  // la voglia di comprare di ogni sera: a caso, ma sempre uguale per lo stesso seme
  const wants = dice(seed)

  function buy(model: CatalogId): Id | null {
    for (const [col, row, facing] of SPOTS[model]) {
      const id = send({ do: 'furniture.buy', model, place: { ...lot(col, row), facing }, cost: getFurniture(model).price })
      if (id !== null) return id
    }
    return null
  }
  // dopo i primi tre si va nell'ordine di prodotti.csv
  const sold = (keeps: Keeps): CatalogId[] => PRODUCTS.filter((one) => one.phase === 1 && one.keeps === keeps && !NOT_SOLD_YET.includes(one.id)).sort((a, b) => a.line - b.line).map(({ id }) => id)
  const pantry = [...new Set([...style.first, ...sold('normal')])], chilled = sold('cold').slice(0, getFurniture(FRIDGE).shelves)
  const give = (id: Id, products: readonly CatalogId[]): void => { products.forEach((product, i) => held.push({ in: id, shelf: i + 1, product })) }

  // ---- ciò che ha in negozio
  const shelfOf = (one: Held): ShelfState => at(one.in).shelves[one.shelf - 1], isReady = (one: Held): boolean => at(one.in).state === 'ready'
  const room = (one: Held): number => Math.floor(getFurniture(at(one.in).model).space / getProduct(one.product).size + 1e-9)
  const unitsOn = (one: Held): number => (shelfOf(one).product === one.product ? shelfOf(one).units : 0)
  const count = (all: readonly ({ readonly product: CatalogId | null; readonly units: number } | null)[], product: CatalogId): number => sum(all.map((one) => (one?.product === product ? one.units : 0)))
  const behind = (product: CatalogId): number => count(state.dock, product) + count(state.furniture.filter(({ model }) => model === RACK).flatMap(({ shelves }) => shelves), product)
  const coming = (product: CatalogId): number => count(state.deliveries.flatMap(({ goods }) => goods), product)
  const products = (): CatalogId[] => [...new Set(held.map(({ product }) => product))]
  const till = buy(TILL) ?? 0
  const bags = (): number => at(till).shelves[0].units

  // ---- gli ordini
  const past = new Map<CatalogId, number[]>()
  /** Quanto se ne vende al giorno: la media degli ultimi quattro, 8 se non ha ancora venduto. */
  const usual = (product: CatalogId): number => { const last = (past.get(product) ?? []).slice(-4); return Math.max(1, last.length ? sum(last) / last.length : 8) }
  const cart = (lines: readonly OrderLine[]): { total: Cents; refused: boolean } => {
    const page = readPage(state, { page: 'cart', cart: lines }) as CartPage
    return { total: page.total, refused: page.can.pay !== null }
  }
  let tight = false
  function order(keep: number): void {
    const wanted = products().map((product) => {
      const has = behind(product) + coming(product) + sum(held.filter((one) => one.product === product).map(unitsOn)), fits = sum(held.filter((one) => one.product === product).map(room))
      return { product, days: has / usual(product), crates: Math.min(4, Math.max(1, Math.trunc((fits - has) / getProduct(product).crate))) }
    }).filter((one) => one.days < 1.6).sort((a, b) => a.days - b.days)
    let lines: readonly OrderLine[] = bags() + behind(BAGS) + coming(BAGS) < 130 ? [{ product: BAGS, crates: 1 }] : []
    if (lines.length && cart(lines).refused) lines = []
    for (const { product, days: lasts, crates } of wanted) for (let i = 0; i < crates; i++) {
      const more = lines.some((one) => one.product === product) ? lines.map((one) => (one.product === product ? { ...one, crates: one.crates + 1 } : one)) : [...lines, { product, crates: 1 }]
      const { total, refused } = cart(more)
      if (state.money.balance - total <= euros(keep)) continue
      if (!refused) lines = more
      else if (lasts < 0.8 && !chilled.includes(product)) tight = true
    }
    if (lines.length) send({ do: 'goods.order', lines, cost: cart(lines).total })
  }

  // ---- il lavoro: un viaggio o un cliente alla volta
  const line = () => state.lines.find(({ checkout }) => checkout === till)?.people ?? [], receipts = (): number => sum(state.money.days.map((one) => one.receipts))
  let doing: 'trip' | 'customer' | null = null, loaded = false, paid = 0, noticed: number | null = null
  const same = (one: OwnerWork, other: OwnerWork): boolean => JSON.stringify(one) === JSON.stringify(other)
  /** Si accorge che c'è da fare altro, e ci mette un attimo prima di cliccare; ciò che faceva prima lo toglie dalla lista. `also`: subito dopo, nello stesso viaggio. */
  function work(next: OwnerWork, as: typeof doing, also?: OwnerWork): void {
    const mine = state.tasks.filter(({ who }) => who === ownerOf(state).id), isDoing = mine.length > 0 && same(mine[0].work, next)
    if (!isDoing) {
      noticed ??= minute()
      if (minute() - noticed < style.pause) return
      if (send({ do: 'owner.work', work: next }) !== null) for (const { id } of mine) if (state.tasks.some((one) => one.id === id)) send({ do: 'owner.drop', task: id })
    }
    if (also && !state.tasks.some((one) => same(one.work, also))) send({ do: 'owner.work', work: also })
    noticed = null
    doing = as
  }
  /** I ripiani in cui ci sta quasi un collo, e il collo c'è, dal più vuoto: a mano se ne portano due (ME-58). */
  function emptiest(): OwnerWork[] {
    const all = held.filter((one) => isReady(one) && shelfOf(one).label === one.product && behind(one.product) > 0 && room(one) - unitsOn(one) >= Math.min(getProduct(one.product).crate * 0.8, room(one) * 0.6))
    const full = (one: Held): number => shelfOf(one).units / room(one)
    return all.sort((a, b) => full(a) - full(b)).map((one) => ({ kind: 'restock', furniture: one.in, shelves: [one.shelf] }))
  }
  function decide(): void {
    const owner = ownerOf(state), task = state.tasks.find(({ who }) => who === owner.id), waiting = line(), carries = owner.goods.length > 0
    if (owner.gesture?.kind === 'scan' || owner.gesture?.kind === 'build' || task?.work.kind === 'build') return
    // un viaggio cominciato si finisce
    if (doing === 'trip') {
      if (task && carries) loaded = true
      if (task && (carries || !loaded)) return
      doing = null
      loaded = false
    }
    const parcel = state.furniture.find((one) => one.state === 'parcel')
    if (parcel && waiting.length === 0) return work({ kind: 'build', furniture: parcel.id }, null)
    const [empty, next] = emptiest()
    if (at(till).state === 'ready' && bags() < 20 && behind(BAGS) > 0) { loaded = false; return work({ kind: 'restock', furniture: till, shelves: [1] }, 'trip', empty) }
    const isTold = doing === 'customer' && paid === receipts()
    if (waiting.length && isTold) return
    if (waiting.length && (waiting.length >= 2 || state.now - waiting[0].since >= 6 * MINUTE || !empty)) { paid = receipts(); return work({ kind: 'serve', station: till }, 'customer') }
    if (empty) { loaded = false; return work(empty, 'trip', next) }
    if (at(till).state === 'ready') work({ kind: 'serve', station: till }, null)
  }

  // ---- la sera
  const costs: number[] = [], finds: number[] = [], visits = new Map<Id, VisitState>()
  let rack = 0, fridge = false, asked = 0, found = 0
  /** Chi se n'è andato: quanti articoli della sua lista ha cercato, e quanti ne ha trovati. */
  function watch(): void {
    const here = new Set(state.people.map(({ id }) => id))
    for (const { id, visit } of state.people) if (visit) visits.set(id, visit)
    for (const [id, { list }] of visits) if (!here.has(id)) {
      visits.delete(id)
      asked += list.filter(({ went }) => went && went !== 'without').length
      found += list.filter(({ went }) => went === 'taken').length
    }
  }
  function closeAccounts(): void {
    const lines = state.money.rows.filter((row) => row.day === day() && row.kind === 'sale').flatMap((row) => row.lines).filter(({ product }) => product !== BAGS)
    for (const product of products()) past.set(product, [...(past.get(product) ?? []), sum(lines.filter((one) => one.product === product).map(({ units }) => units))])
    costs.push(sum(lines.map(({ product, units }) => units * getProduct(product).cost)))
    finds.push(found / Math.max(1, asked))
    asked = found = 0
  }
  const missing = (): CatalogId | undefined => pantry.find((product) => !held.some((one) => one.product === product))
  function shelf(when: number): boolean {
    const product = missing(), id = product && buy(SHELF)
    if (!product || typeof id !== 'number') return false
    give(id, [product])
    const all = state.furniture.filter(({ model }) => model === SHELF).length
    if (all === 2) bought.second = when
    if (all === 3) bought.third = when
    return true
  }
  function storage(): boolean {
    if (buy(RACK) === null) return false
    rack++
    tight = false
    bought.rack ??= day()
    return true
  }
  function invest(): void {
    if (wants() > style.buys) return
    const last = costs.slice(-3), keeps = euros(style.reserve) + (sum(last) / last.length) * style.goods, can = (much: number): boolean => state.money.balance - euros(much) >= keeps
    for (let i = 0; i < 6; i++) {
      if (products().length < style.shelves) { if (!can(185) || !shelf(day())) return }
      else if (!rack && (fridge || style.rackFirst)) { if (!can(260) || !storage()) return }
      else if (!fridge) {
        const id = can(1_150) ? buy(FRIDGE) : null
        if (id === null) return
        fridge = true
        bought.fridge = day()
        give(id, chilled)
      } else if (tight && can(260)) { if (!storage()) return }
      // prima si riempie ciò che c'è già
      else if (sum(finds.slice(-2)) / Math.min(2, finds.length) < 0.75 || !missing() || !can(185) || !shelf(day())) return
    }
  }

  // ---- le giornate
  for (let i = 0; i < style.before; i++) shelf(0)
  order(100)
  let isOpened = false, evening = 0
  while (day() <= days) {
    if (skippingTo(state) !== null) { advance(state, state.now + MINUTE); continue }
    for (const one of held) if (isReady(one) && shelfOf(one).label !== one.product) send({ do: 'shelf.assign', furniture: one.in, shelves: [one.shelf], product: one.product })
    if (!isOpened && at(till).state === 'ready' && bags() > 0 && held.every((one) => shelfOf(one).units > 0)) isOpened = send({ do: 'shop.open' }) !== null
    if (style.orders.includes(hour())) order(20)
    if (hour() >= CLOSES && state.shop.state === 'closed' && evening !== day() && isOpened) {
      evening = day()
      closeAccounts()
      invest()
      order(20)
      send({ do: 'time.skip', before: 180 })
      continue
    }
    decide()
    advance(state, state.now + MINUTE)
    watch()
  }
  const profit = state.money.days.slice(0, days).map(({ profit: { income, goods, bags: paper, transport } }) => (income + goods + paper + transport) / 100)
  return { days: bought, profit, receipts: state.money.days.slice(0, days).map(({ receipts }) => receipts), wrong: check(state).map(({ rule, says }) => `${rule}: ${says}`) }
}

/** Numeri da 0 a 1, sempre gli stessi per lo stesso seme: le mosse dei giocatori non usano la sorte del gioco. */
function dice(seed: number): () => number {
  let now = Math.imul(seed, 0x9e3779b1) >>> 0
  return () => {
    now = (now + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(now ^ (now >>> 15), now | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}
