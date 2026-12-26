// La forma di una partita (docs/tecnica/salvataggi.md, 3): le voci di state.ts, una per una. Chi ne aggiunge una là non può
// dimenticarla qui, perché il progetto non si compila più.
import { FURNITURE, STRUCTURE, TREE_NODES, getFurniture } from '../../catalog'
import type { PageState } from '../../shared/envelopes'
import type {
  Awake, Building, Carried, DayAccount, DeliveryState, FurnitureState, GoodsCount, GrowthState, Handling, HistoryState, KindTotal, LedgerRow,
  MoneyState, Part, PersonState, PieceState, PlanState, RoomState, ShelfState, ShopState, SpotTint, Stack, State, Stay, TaskState, Trip, TruckState, WallTint,
} from '../state'
import { either, list, maybe, measure, named, object, oneOf, pair, such, text, whole, type Shape } from './shape'
import { edge, facing, place, product, work } from './shared-shapes'

const awake = { wake: maybe(whole), order: whole }
const stack = object<Stack>({ product, units: whole })
const stay = either(
  object<Extract<Stay, { readonly at: 'atDock' }>>({ at: oneOf('atDock'), crate: whole }),
  object<Exclude<Stay, { readonly at: 'atDock' }>>({ at: oneOf('inStockroom', 'onShelf'), furniture: whole, shelf: whole }),
)
const parts = list(object<Part>({ place: stay, units: whole }))
const moneyKind = oneOf('sale', 'goods', 'furniture', 'works', 'land', 'resale')
/** Ciò che si vende già alla partenza non lo apre nessun nodo: nel catalogo al suo posto c'è `start`. */
const node = either(named(TREE_NODES), oneOf('start'))

const furniture = such(object<FurnitureState>({
  ...awake, id: whole, model: named(FURNITURE), number: whole, place, paid: whole,
  state: oneOf('ghost', 'parcel', 'ready'), built: whole, shelves: list(object<ShelfState>({ label: maybe(product), product: maybe(product), units: whole })),
  // i ripiani di un modello possono cambiare nel catalogo: con un ripiano in meno la merce non saprebbe dove stare
}), ({ model, shelves }) => (shelves.length === getFurniture(model).shelves ? null : `: i ripiani sono ${shelves.length}, ${model} ne ha ${getFurniture(model).shelves}`))

const person = object<PersonState>({
  ...awake, id: whole, kind: oneOf('owner', 'customer', 'employee'), look: whole, wardrobe: whole, cell: whole, from: maybe(whole), since: whole,
  facing, heading: maybe(facing), goal: maybe(whole), goods: list(object<Carried>({ product, units: whole, home: maybe(stay) })),
  gesture: maybe(either(object<Building>({ kind: oneOf('build'), furniture: whole }), object<Handling>({ kind: oneOf('take', 'put'), product, parts }))),
})

export const GAME: Shape<State> = object<State>({
  game: text, seed: whole, now: whole, nextId: whole, nextOrder: whole,
  midnight: such(object<Awake>(awake), ({ wake }) => (wake === null ? '.wake manca: la mezzanotte non verrebbe mai' : null)),
  shop: object<ShopState>({
    name: text, symbol: whole, main: whole, second: whole, sign: named(STRUCTURE),
    difficulty: oneOf('easy', 'normal', 'hard'), state: oneOf('open', 'closing', 'closed'),
  }),
  plan: object<PlanState>({
    lots: list(whole),
    rooms: list(object<RoomState>({ use: oneOf('sales', 'back', 'dock'), cells: list(whole) })),
    pieces: list(object<PieceState>({ edge, piece: named(STRUCTURE), paid: whole })),
    crates: list(whole), truckWay: list(whole),
    floorTints: list(object<SpotTint>({ cell: whole, tint: whole })),
    wallTints: list(object<WallTint>({ edge, tints: pair(maybe(whole)) })),
  }),
  furniture: list(furniture),
  deliveries: list(object<DeliveryState>({ ...awake, id: whole, orderId: whole, arrives: whole, goods: list(stack) })),
  dock: list(maybe(stack)),
  truck: object<TruckState>({ ...awake, doing: oneOf('away', 'coming', 'here', 'leaving'), since: whole, brought: list(stack) }),
  people: list(person),
  tasks: list(object<TaskState>({ id: whole, work, who: whole, trip: maybe(object<Trip>({ product, take: parts, put: parts })), toFill: list(stay) })),
  money: object<MoneyState>({
    start: whole, balance: whole,
    rows: list(object<LedgerRow>({ day: whole, at: whole, kind: moneyKind, amount: whole, profit: whole, after: whole, about: maybe(either(whole, text)) })),
    days: list(object<DayAccount>({ day: whole, kinds: list(object<KindTotal>({ kind: moneyKind, amount: whole, profit: whole })) })),
  }),
  growth: object<GrowthState>({ xp: whole, level: whole, points: whole, families: list(object<GrowthState['families'][number]>({ node, since: whole })) }),
  history: object<HistoryState>({ goods: list(object<GoodsCount>({ product, bought: whole, sold: whole })) }),
})

/** Ciò che si salva con la partita ma non è della partita (AS-59). */
export const PAGE: Shape<PageState> = object<PageState>({
  camera: object<PageState['camera']>({ x: measure, z: measure, floor: whole, distance: measure, turn: measure }),
})
