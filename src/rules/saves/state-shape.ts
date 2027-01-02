// La forma di una partita (docs/tecnica/salvataggi.md, 3): le voci di state.ts, una per una. Chi ne aggiunge una là non può
// dimenticarla qui, perché il progetto non si compila più.
import { DEPARTMENTS, FURNITURE, STRUCTURE, TREE_NODES, getFurniture } from '../../catalog'
import type { CatalogId, Named } from '../../shared/basics'
import type { Opening } from '../../shared/commands'
import type { PageState } from '../../shared/envelopes'
import type { PriceMoment, ShelfMoment } from '../../shared/pages/account'
import type { OwnerSaying } from '../../shared/pages/saying'
import { CARRIERS, TRAVELS, type Thought } from '../../shared/visitors'
import type {
  AimState, ArticleState, Awake, BrowseState, Browsing, Building, Carried, CauseTotal, DayAccount, DeliveryState, DepartmentCount, FurnitureState, GoodsCount, GroupState, GrowthState, Handling,
  HistoryState, HourState, InLine, KindTotal, LackState, LateState, LedgerRow, Lending, LimitState, Line, LineState, Missing, MoneyState, NoticeCode, NoticeState, OnShelf, Part, PartyState, PastVisit, Paying, PersonState, PhotoState, Picking,
  BoughtCells, PieceState, PlanState, PriceState, RoomState, SalesState, Scanning, ShelfState, ShopState, SoldState, SpotTint, Stack, State, Stay, SwapState, TaskState, ThoughtState, Trip, TruckState, VisitState, VisitsState, WallTint,
} from '../state'
import { byCode, either, flag, list, maybe, measure, named, none, object, oneOf, pair, such, text, whole, type Shape } from './shape'
import { edge, facing, place, product, work } from './shared-shapes'

const awake = { wake: maybe(whole), order: whole }
const stack = object<Stack>({ product, units: whole })
const stay = either(
  object<Extract<Stay, { readonly at: 'atDock' }>>({ at: oneOf('atDock'), crate: whole }),
  object<Exclude<Stay, { readonly at: 'atDock' }>>({ at: oneOf('inStockroom', 'onShelf'), furniture: whole, shelf: whole }),
)
const onShelf = object<OnShelf>({ at: oneOf('onShelf'), furniture: whole, shelf: whole })
const parts = list(object<Part>({ place: stay, units: whole }))
const lines = list(object<Line>({ product, units: whole, price: whole }))
const sold = list(object<SoldState>({ product, units: whole, income: whole }))
const moneyKind = oneOf('sale', 'goods', 'furniture', 'works', 'land', 'resale')
/** Ciò che si vende già alla partenza non lo apre nessun nodo: nel catalogo al suo posto c'è `start`. */
const node = either(named(TREE_NODES), oneOf('start'))

const furniture = such(object<FurnitureState>({
  ...awake, id: whole, model: named(FURNITURE), number: whole, place, paid: whole,
  state: oneOf('ghost', 'parcel', 'ready'), built: whole, shelves: list(object<ShelfState>({ label: maybe(product), product: maybe(product), units: whole })),
  // i ripiani di un modello possono cambiare nel catalogo: con un ripiano in meno la merce non saprebbe dove stare
}), ({ model, shelves }) => (shelves.length === getFurniture(model).shelves ? null : `: i ripiani sono ${shelves.length}, ${model} ne ha ${getFurniture(model).shelves}`))

const thing = object<Named>({ id: whole, model: named(FURNITURE), number: whole })
const here = maybe(object({ furniture: thing, shelf: whole }))
const shelfMoment = object<ShelfMoment>({
  at: whole, shelf: here, inStockroom: whole, atDock: whole,
  owner: byCode<OwnerSaying>({
    'owner.idle': object({ code: oneOf('owner.idle') }), 'owner.going': object({ code: oneOf('owner.going') }),
    'owner.build': object({ code: oneOf('owner.build'), furniture: thing }), 'owner.serve': object({ code: oneOf('owner.serve'), furniture: thing }),
    'owner.restock': object({ code: oneOf('owner.restock'), product }), 'owner.takeBack': object({ code: oneOf('owner.takeBack'), product }),
    'owner.finishing': object({ code: oneOf('owner.finishing'), furniture: thing }),
    'owner.putBack': object({ code: oneOf('owner.putBack'), product }), 'owner.store': object({ code: oneOf('owner.store'), product }),
  }),
})
const priceMoment = object<PriceMoment>({ at: whole, price: whole, most: whole })
/** Ogni causa ha la sua fotografia (CL-99). */
const cause = either(
  object<Extract<CauseTotal, { readonly cause: 'missing' }>>({ cause: oneOf('missing'), product, customers: whole, lost: maybe(whole), moment: maybe(shelfMoment) }),
  object<Extract<CauseTotal, { readonly cause: 'price' }>>({ cause: oneOf('price'), product, customers: whole, lost: maybe(whole), moment: maybe(priceMoment) }),
)

const party = { people: whole, travel: oneOf(...TRAVELS), budget: whole, carrier: oneOf(...CARRIERS), came: whole, paid: maybe(whole), joined: maybe(whole), out: maybe(whole) }
/** Quelli che parlano di un prodotto. */
type About = Extract<Thought, { readonly product: CatalogId }>
const thought = either(
  object<{ readonly is: About['is']; readonly product: CatalogId }>({ is: oneOf('goodPrices', 'tooDear', 'notFound'), product }),
  object<{ readonly is: Exclude<Thought, About>['is'] }>({ is: oneOf('nothingSold', 'longQueue', 'noBags', 'foundAll', 'wantsBasket', 'wantsCart', 'noPlants', 'noParking') }),
)
const spree = {
  swaps: list(object<SwapState>({ product, instead: product })), impulse: maybe(product),
  lacked: list(object<LackState>({ product, units: whole, price: whole, at: whole, shelf: here })),
  browse: maybe(object<BrowseState>({ at: whole, sold: list(product), seen: list(object({ furniture: whole, shelf: whole })), gaveUp: maybe(whole) })),
  thoughts: list(object<ThoughtState>({ at: whole, thought })), group: whole, day: whole, taken: lines, moment: maybe(either(shelfMoment, priceMoment)),
  list: list(object<ArticleState>({ product, units: whole, matters: oneOf('essential', 'normal', 'optional'), went: maybe(oneOf('taken', 'similar', 'missing', 'price', 'without', 'noRoom')) })),
}
const visit = object<VisitState>({
  ...spree, swap: maybe(product), party: maybe(object<PartyState>({ ...party, errand: maybe(oneOf('basket', 'cart', 'return')), entered: maybe(whole) })), leaving: flag,
  aim: maybe(object<AimState>({ furniture: whole, shelf: whole, product })),
})
const working = either(
  object<Building>({ kind: oneOf('build'), furniture: whole }),
  either(object<Handling>({ kind: oneOf('take', 'put'), product, parts }), object<Scanning>({ kind: oneOf('scan'), checkout: whole, customer: whole })),
)
const shopping = either(
  object<Picking>({ kind: oneOf('pick'), product, units: whole, price: whole, place: onShelf }),
  either(object<Missing>({ kind: oneOf('miss'), product, went: oneOf('missing', 'price', 'without'), price: maybe(whole), place: maybe(onShelf) }), object<Paying>({ kind: oneOf('pay'), checkout: whole })),
)
const person = object<PersonState>({
  ...awake, id: whole, kind: oneOf('owner', 'customer', 'employee'), look: whole, wardrobe: whole, cell: whole, from: maybe(whole), since: whole,
  facing, heading: maybe(facing), goal: maybe(whole), goods: list(object<Carried>({ product, units: whole, home: maybe(stay) })),
  gesture: maybe(either(working, either(shopping, either(object<Lending>({ kind: oneOf('borrow', 'giveBack'), furniture: whole }), object<Browsing>({ kind: oneOf('browse'), furniture: whole, shelf: whole }))))),
  visit: maybe(visit),
})

type Of<Code extends NoticeCode> = Extract<NoticeState, { readonly code: Code }>
const told = { id: whole, since: whole, until: maybe(whole), read: flag }
/** Il rimedio ha un'ora solo se la merce sta arrivando. */
const remedy = { then: oneOf('coming', 'restock', 'aboard', 'order') }, arriving = { then: oneOf('arrives'), at: whole }
/** Per le buste c'è anche l'ordine che sarebbe rifiutato: per il posto, o per i soldi che mancano. */
const noRoom = { then: oneOf('makeRoom') }, short = { then: oneOf('tooPoor'), missing: whole }
/** Le buste di una cassa: con chi aspetta, o con il negozio che non apre, se per questo è ferma. Se si può servire a un'altra non è ferma. */
const bags = { furniture: thing, units: whole }, serving = { then: oneOf('serve'), other: thing }, opening = { stops: oneOf('opening') }, customers = { stops: oneOf('customers'), waiting: whole }
const notice = byCode<NoticeState>({
  'checkout.unserved': object<Of<'checkout.unserved'>>({ ...told, code: oneOf('checkout.unserved'), about: whole, data: object({ furniture: thing, waiting: whole }) }),
  'checkout.bags': object<Of<'checkout.bags'>>({
    ...told, code: oneOf('checkout.bags'), about: whole, data: either(
      either(
        either(
          either(object({ ...bags, ...remedy }), object({ ...bags, ...arriving })),
          either(object({ ...bags, ...noRoom }), object({ ...bags, ...short })),
        ),
        object({ ...bags, ...serving }),
      ),
      either(
        either(
          either(object({ ...bags, ...remedy, ...opening }), object({ ...bags, ...arriving, ...opening })),
          either(object({ ...bags, ...noRoom, ...opening }), object({ ...bags, ...short, ...opening })),
        ),
        either(
          either(object({ ...bags, ...remedy, ...customers }), object({ ...bags, ...arriving, ...customers })),
          either(object({ ...bags, ...noRoom, ...customers }), object({ ...bags, ...short, ...customers })),
        ),
      ),
    ),
  }),
  'shop.nothingToSell': object<Of<'shop.nothingToSell'>>({ ...told, code: oneOf('shop.nothingToSell'), about: none, data: object({}) }),
  'product.missing': object<Of<'product.missing'>>({ ...told, code: oneOf('product.missing'), about: product, data: either(object(remedy), object(arriving)) }),
  'stockroom.full': object<Of<'stockroom.full'>>({ ...told, code: oneOf('stockroom.full'), about: none, data: object({ crates: whole }) }),
  'truck.holding': object<Of<'truck.holding'>>({ ...told, code: oneOf('truck.holding'), about: none, data: object({ crates: whole }) }),
  'parcel.arrived': object<Of<'parcel.arrived'>>({ ...told, code: oneOf('parcel.arrived'), about: whole, data: object({ furniture: thing }) }),
  'furniture.ready': object<Of<'furniture.ready'>>({ ...told, code: oneOf('furniture.ready'), about: whole, data: object({ furniture: thing }) }),
  'delivery.arrived': object<Of<'delivery.arrived'>>({ ...told, code: oneOf('delivery.arrived'), about: none, data: object({ crates: whole, stockroom: whole, dock: whole }) }),
  'day.closed': object<Of<'day.closed'>>({ ...told, code: oneOf('day.closed'), about: none, data: object({ day: whole, money: whole }) }),
  'customers.foundNothing': object<Of<'customers.foundNothing'>>({ ...told, code: oneOf('customers.foundNothing'), about: none, data: object({ customers: whole, product }) }),
})

export const GAME: Shape<State> = object<State>({
  game: text, seed: whole, now: whole, nextId: whole, nextOrder: whole,
  midnight: such(object<Awake>(awake), ({ wake }) => (wake === null ? '.wake manca: la mezzanotte non verrebbe mai' : null)),
  shop: object<ShopState>({
    ...awake, since: whole, week: list(list(object<Opening>({ from: whole, to: whole }))), started: flag, byHand: flag, waiting: flag,
    name: text, symbol: whole, main: whole, second: whole, sign: named(STRUCTURE),
    difficulty: oneOf('easy', 'normal', 'hard'), state: oneOf('open', 'closing', 'closed'),
  }),
  plan: object<PlanState>({
    lots: list(whole),
    rooms: list(object<RoomState>({ use: oneOf('sales', 'back', 'dock'), cells: list(whole) })),
    pieces: list(object<PieceState>({ edge, piece: named(STRUCTURE), paid: whole })),
    crates: list(whole), truckWay: list(whole),
    bought: list(object<BoughtCells>({ paid: whole, cells: list(whole) })),
    floorTints: list(object<SpotTint>({ cell: whole, tint: whole })),
    wallTints: list(object<WallTint>({ edge, tints: pair(maybe(whole)) })),
  }),
  furniture: list(furniture),
  deliveries: list(object<DeliveryState>({ ...awake, id: whole, orderId: whole, arrives: whole, goods: list(stack) })),
  dock: list(maybe(stack)),
  limits: list(object<LimitState>({ product, min: whole, max: whole })),
  truck: object<TruckState>({ ...awake, doing: oneOf('away', 'coming', 'here', 'leaving'), since: whole, brought: list(stack) }),
  people: list(person),
  tasks: list(object<TaskState>({ id: whole, work, who: whole, trips: list(object<Trip>({ product, take: parts, put: parts })), toFill: maybe(list(stay)) })),
  visits: object<VisitsState>({
    ...awake, photo: maybe(object<PhotoState>({ asked: list(product), shown: list(product) })), late: list(object<LateState>({ group: whole, day: whole, at: whole })), inside: list(whole), openDays: whole,
  }),
  lines: list(object<LineState>({ checkout: whole, people: list(object<InLine>({ who: whole, since: whole })), coming: list(whole) })),
  money: object<MoneyState>({
    start: whole, balance: whole, prices: list(object<PriceState>({ product, price: whole })),
    rows: list(object<LedgerRow>({
      day: whole, at: whole, kind: moneyKind, amount: whole, profit: whole, after: whole, about: maybe(either(whole, text)),
      lines,
    })),
    days: list(object<DayAccount>({
      day: whole, kinds: list(object<KindTotal>({ kind: moneyKind, amount: whole })),
      profit: object<DayAccount['profit']>({ income: whole, goods: whole, bags: whole, transport: whole }),
      receipts: whole, causes: list(cause), closing: whole,
    })),
  }),
  growth: object<GrowthState>({ xp: whole, level: whole, points: whole, families: list(object<GrowthState['families'][number]>({ node, since: whole })) }),
  groups: list(object<GroupState>({
    id: whole, wardrobe: whole, visits: whole, first: whole, last: whole, days: whole, spent: whole, departments: list(object<DepartmentCount>({ department: named(DEPARTMENTS), units: whole })), recent: list(product),
  })),
  notices: list(notice),
  history: object<HistoryState>({
    goods: list(object<GoodsCount>({ product, bought: whole, sold: whole, today: whole, billed: whole })),
    hours: list(object<HistoryState['hours'][number]>({ day: whole, hours: list(object<HourState>({ hour: whole, entered: whole, bought: whole, people: whole, line: whole, kinds: list(object<KindTotal>({ kind: moneyKind, amount: whole })) })) })),
    visits: list(object<PastVisit>({ ...party, ...spree, id: whole, look: whole, wardrobe: whole, entered: whole, left: whole })),
    sales: object<SalesState>({
      days: list(object<SalesState['days'][number]>({ day: whole, goods: sold })), weeks: list(object<SalesState['weeks'][number]>({ from: whole, goods: sold })),
    }),
  }),
})

/** Ciò che si salva con la partita ma non è della partita (AS-59). */
export const PAGE: Shape<PageState> = object<PageState>({
  camera: object<PageState['camera']>({ x: measure, z: measure, floor: whole, distance: measure, turn: measure }),
})
