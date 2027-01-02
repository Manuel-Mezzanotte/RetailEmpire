// La pianta come serve a chi cammina e a chi posa (docs/tecnica/regole.md, 7): tabelle con una voce per casella, che dicono dove si può
// stare e da che parte si esce. Si ricavano dall'edificio e dagli arredi, e non si salvano mai.
import { BLOCK_ROWS, LOTS, getFurniture, getStructure, type Area } from '../../catalog'
import { cellNumber, type CatalogId, type Cents, type Facing, type Named, type Place } from '../../shared/basics'
import type { StructureLook } from '../../shared/frame'
import { beside } from '../beside'
import type { State } from '../state'
import { FACINGS, FLOOR_CELLS, NOWHERE, areaCells, cellBeside, cellsAcross, edgeNumber, edgesFrom, opposite, sideOf } from './cells'
import type { RoadMap } from './roads'
import { structureOf } from './structure'

/** Chi cammina: i clienti, che non vanno dappertutto (CO-11); la squadra; e chi della squadra porta merce, che non passa da un ingresso (CO-12). */
export type Walkers = 'customers' | 'squad' | 'carriers'
/** Chi può stare in una casella, o passare da un bordo: un bit per ognuno. */
const WHO: Readonly<Record<Walkers, number>> = { customers: 1, squad: 2, carriers: 1 << 2 }
const NOBODY = 0, ALL_SQUAD = WHO.squad | WHO.carriers, EVERYONE = WHO.customers | ALL_SQUAD, ENTRANCE = WHO.customers | WHO.squad

/** Un arredo, per quanto serve alla pianta: come si chiama in un messaggio, dove sta, a che punto è; e quanto si è pagato, se sta sul piazzale. */
export interface Placed extends Named { readonly place: Place; readonly state: 'ghost' | 'parcel' | 'ready'; readonly paid?: Cents }
/** Un pezzo di muro: un muro, una finestra, una vetrata, una porta. */
export type WallPiece = StructureLook['edges'][number]
/** Una porta: se è un ingresso (CO-13), e le caselle subito davanti e subito dietro, per tutta la sua larghezza (CO-48). */
export interface Door { readonly entrance: boolean; readonly cells: readonly number[] }

export interface Plan {
  /** Ciò da cui si ricava tutto il resto. Gli arredi sono in ordine di id: il primo è il primo comprato. */
  readonly structure: StructureLook
  readonly furniture: readonly Placed[]
  /** Di ogni casella il numero della stanza; 0 fuori. Un piano dopo l'altro. */
  readonly rooms: Uint16Array
  /** I pezzi di muro, dal numero del loro bordo: uno largo due bordi c'è due volte. */
  readonly pieces: ReadonlyMap<number, WallPiece>
  readonly doors: readonly Door[]
  /** Chi ci può stare in piedi, prima degli arredi e dopo. */
  readonly ground: Uint8Array
  readonly stand: Uint8Array
  /** Come `stand`, ma ci sono anche le sagome: vale per posare e per le vie da non chiudere (CO-49). */
  readonly solid: Uint8Array
  /** Di ogni casella e di ogni lato, chi passa da quel bordo: dove non c'è un muro, tutti. */
  readonly passes: Uint8Array
  /** Da che lati si esce, un bit per lato: verso una casella in cui si può stare, senza un muro in mezzo. */
  readonly exits: Readonly<Record<Walkers, Uint8Array>>
  /** Le mappe delle strade già fatte su questa pianta (roads.ts): cambiata la pianta, si buttano con lei. */
  readonly roads: Map<string, RoadMap>
}

/** La pianta di adesso. Si rifà da sola la prima volta che serve dopo un cambiamento. */
export function planOf(state: State): Plan {
  const side = beside(state)
  return (side.plan ??= buildPlan(structureOf(state), state.furniture))
}

/** Il rettangolo che copre un arredo: girato di un quarto, larghezza e profondità si scambiano (CO-04). */
export function areaOf(model: CatalogId, place: Place): Area {
  const { width, depth } = getFurniture(model)
  const turned = place.facing % 2 === 1
  // ciò che è appeso ha profondità 0, e sta nella sua casella (CO-44)
  return { at: place, width: Math.max(turned ? depth : width, 1), depth: Math.max(turned ? width : depth, 1) }
}
/** Le sue caselle. */
export const footprint = (model: CatalogId, place: Place): readonly number[] => areaCells(areaOf(model, place))
export const hasFloor = ({ structure }: Pick<Plan, 'structure'>, floor: number): boolean => floor >= 0 && floor < structure.rooms.length

/** Se un arredo ferma chi cammina (CO-44): quelli in piedi sì, tranne la pensilina d'ingresso; di quelli piatti, solo i posti auto. */
export function blocks(model: CatalogId): boolean {
  const { stands, data } = getFurniture(model)
  return stands === 'floor' || (stands === 'outdoor' && model !== 'entrance-canopy') || (stands === 'yard' && data.cars !== undefined)
}

/** Che posto è una casella: la stanza in cui sta, o `outside`. Lo scarico è all'aperto, ma è un posto suo. */
export const roomUse = ({ structure, rooms }: Pick<Plan, 'structure' | 'rooms'>, cell: number): StructureLook['uses'][number] | 'outside' =>
  (cell === NOWHERE || rooms[cell] === 0 ? 'outside' : structure.uses[rooms[cell] - 1])

/**
 * Chi passa da una porta (CO-13). Se dà su un retro o sullo scarico, solo la squadra. Fra una sala e l'esterno è un ingresso: ci passano
 * tutti, ma la squadra non con la merce (CO-12). Fra due sale passano tutti.
 */
function doorFor(plan: Pick<Plan, 'structure' | 'rooms'>, cells: readonly number[]): number {
  const found = cells.map((cell) => roomUse(plan, cell))
  if (found.includes('back') || found.includes('dock')) return ALL_SQUAD
  return found.includes('outside') ? ENTRANCE : EVERYONE
}

/** `furniture` in ordine di id. */
export function buildPlan(structure: StructureLook, furniture: readonly Placed[]): Plan {
  const cells = structure.rooms.length * FLOOR_CELLS
  const rooms = new Uint16Array(cells)
  structure.rooms.forEach((floor, index) => rooms.set(floor, index * FLOOR_CELLS))

  // Dove si può stare. All'aperto: nei terreni comprati e sul marciapiede pubblico, dove si passa sempre (CO-10).
  const ground = new Uint8Array(cells)
  for (const number of structure.lots) for (const cell of areaCells(LOTS[number])) ground[cell] = EVERYONE
  ground.fill(EVERYONE, cellNumber({ col: 1, row: BLOCK_ROWS + 1, floor: 0 }), FLOOR_CELLS)
  for (const cell of structure.truckPath) ground[cellNumber(cell)] = ALL_SQUAD
  for (let cell = 0; cell < cells; cell++) if (rooms[cell] > 0) ground[cell] = structure.uses[rooms[cell] - 1] === 'sales' ? EVERYONE : ALL_SQUAD
  for (const cell of structure.dockCells) ground[cellNumber(cell)] = NOBODY

  const stand = ground.slice(), solid = ground.slice()
  for (const { model, place, state } of furniture) if (blocks(model)) for (const cell of footprint(model, place)) {
    solid[cell] = NOBODY
    // su una sagoma pagata si cammina finché non arriva il pacco (CO-49)
    if (state !== 'ghost') stand[cell] = NOBODY
  }

  const passes = new Uint8Array(cells * FACINGS.length).fill(EVERYONE)
  const pieces = new Map<number, WallPiece>(), doors: Door[] = []
  for (const piece of structure.edges) {
    const edges = edgesFrom(piece.edge, getStructure(piece.piece).width ?? 1)
    let pass = NOBODY
    if (piece.opens) {
      const cells = edges.flatMap(cellsAcross)
      pass = doorFor({ structure, rooms }, cells)
      doors.push({ entrance: pass === ENTRANCE, cells: cells.filter((cell) => cell !== NOWHERE) })
    }
    for (const edge of edges) {
      const [here, there] = cellsAcross(edge), side = sideOf(edge)
      pieces.set(edgeNumber(edge), piece)
      if (here !== NOWHERE) passes[here * FACINGS.length + side] = pass
      if (there !== NOWHERE) passes[there * FACINGS.length + opposite(side)] = pass
    }
  }

  const exits = { customers: new Uint8Array(cells), squad: new Uint8Array(cells), carriers: new Uint8Array(cells) }
  for (let cell = 0; cell < cells; cell++) {
    if (stand[cell] === NOBODY) continue
    for (const side of FACINGS) {
      const next = cellBeside(cell, side)
      if (next === NOWHERE) continue
      const pass = stand[cell] & stand[next] & passes[cell * FACINGS.length + side]
      if ((pass & WHO.customers) !== 0) exits.customers[cell] |= 1 << side
      if ((pass & WHO.squad) !== 0) exits.squad[cell] |= 1 << side
      if ((pass & WHO.carriers) !== 0) exits.carriers[cell] |= 1 << side
    }
  }
  return { structure, furniture, rooms, pieces, doors, ground, stand, solid, passes, exits, roads: new Map() }
}

/** Ciò che basta per sapere dove si sta e dove si passa. */
export type Floor = Pick<Plan, 'stand' | 'passes'>
/** Se chi cammina può stare in quella casella. */
export const canStand = (plan: Pick<Floor, 'stand'>, cell: number, walkers: Walkers): boolean => (plan.stand[cell] & WHO[walkers]) !== 0
/** Se fra una casella e quella accanto non c'è niente che ferma chi cammina, qualunque cosa ci sia di là. */
export const noWall = (plan: Pick<Floor, 'passes'>, cell: number, side: Facing, walkers: Walkers): boolean =>
  (plan.passes[cell * FACINGS.length + side] & WHO[walkers]) !== 0
