// Che cosa si vede in un punto dello schermo (docs/tecnica/negozio-3d.md, 6.2): fra persone, arredi, muri, colli e il camion, ciò che lo sguardo
// incontra per primo; se non incontra niente, ciò che sta per terra. Calcolo puro.
import { getFurniture } from '../catalog'
import type { Cell, Edge } from '../shared/basics'
import type { Thing } from '../shared/world'
import type { Building } from './building'
import type { Cast } from './cast'
import { besideTruck } from './driving'
import type { Furniture } from './furniture'
import { besideWall, cellAt, cellsOf, onGrid } from './grid'
import type { Parcels } from './parcels'
import type { Gaze } from './picking'
import { gazeAt, intoBox, intoModel, wallUnder } from './picking'
import type { Playback } from './playback'
import type { Roof } from './roof'
import { PANEL } from './shop-sign'
import type { ShopFront } from './shop-front'
import type { Truck } from './truck'

export interface Around {
  readonly play: Playback; readonly furniture: Pick<Furniture, 'all' | 'wallAt'>; readonly parcels: Pick<Parcels, 'boxesOf'>; readonly building: Pick<Building, 'highAt'>
  readonly truck: Pick<Truck, 'now' | 'model'>
  /** Quando chiude l'edificio copre ciò che c'è dentro; i muri, che sono alti, coprono il resto (AS-56). */
  readonly roof: Pick<Roof, 'under'>
  /** Le insegne del piano che si guarda. */
  readonly front: { readonly sign: Pick<ShopFront['sign'], 'shape' | 'spots' | 'wide'> }
  /**
   * Dove si vede il corpo di una persona, che durante un gesto non sta in mezzo alla sua casella, e chi è con lei: un clic su uno qualsiasi vale
   * per tutto il gruppo. `null` finché il file delle persone non c'è.
   */
  readonly cast: Pick<Cast, 'groundOf' | 'together'> | null
}

const upright = (half: number, high: number) => ({ minX: -half, maxX: half, minY: 0, maxY: high, minZ: -half, maxZ: half })
/** Una persona conta per 64 centimetri, più del suo corpo: si muove, ed è piccola. */
const PERSON = upright(0.32, 1.8)
/** Un collo allo scarico: il più grande dei tre. */
export const CRATE = upright(0.24, 0.36)
/** Di quanto può sporgere un arredo dalle sue caselle, per esempio con una maniglia, e quanto è alto al massimo. */
const OUT = 0.3, TALL = 3.2
/** Un muro più basso di così è tagliato. */
const CUT = 2

type Hit = Readonly<{ part: number } & ({ furniture: number; shelf: number | null } | { wall: Edge; side: 0 | 1 } | { other: Thing; cell: Cell } | { roof: Cell })>

/** La prima cosa in piedi. `walking`: per chi deve camminare lì. Le persone non contano, e un muro tagliato lascia vedere che cosa c'è dietro. */
function firstOf(gaze: Gaze, floor: number, { play: { shop, motion, rows }, furniture, parcels, building, truck, cast, roof, front: { sign } }: Around, walking: boolean): Hit | null {
  let first: Hit | null = null
  const nearer = (hit: Hit): void => { if (!first || hit.part < first.part) first = hit }

  for (const [slot, { look, at, model }] of furniture.all) {
    if (look.place.floor !== floor || getFurniture(look.model).stands === 'yard') continue
    // prima la scatola delle sue caselle, che costa poco: quasi tutti gli arredi si fermano qui
    const around = intoBox(gaze, { minX: at.x - at.width / 2 - OUT, maxX: at.x + at.width / 2 + OUT, minY: 0, maxY: TALL, minZ: at.z - at.depth / 2 - OUT, maxZ: at.z + at.depth / 2 + OUT })
    if (around === null || (first && around > (first as Hit).part)) continue
    if (look.state === 'ready') {
      const into = intoModel(gazeAt(at, gaze), model)
      if (into) nearer({ part: into.part, furniture: slot, shelf: into.shelf })
      continue
    }
    // finché non è montato non ha ripiani: si vedono la sua sagoma, o le scatole in cui è arrivato
    const boxes = parcels.boxesOf(slot)
    for (const into of boxes ? boxes.spots.map((spot) => intoModel(gazeAt(spot, gaze, spot.wide), boxes.model)) : [intoModel(gazeAt(at, gaze), model)]) if (into) nearer({ part: into.part, furniture: slot, shelf: null })
  }
  const closed = roof.under(gaze)
  if (closed !== null) nearer({ part: closed, roof: cellAt(...pointAt(gaze, closed), floor) })
  const wall = wallUnder(gaze, floor, (edge) => {
    const here = furniture.wallAt(edge), high = here && building.highAt(here.side)
    return here && high && !(walking && high < CUT) ? { into: here.into, high } : null
  })
  if (wall) nearer({ part: wall.part, wall: wall.edge, side: wall.side })
  const turn = Math.atan2(gaze.eye.x - gaze.ground.x, gaze.eye.z - gaze.ground.z)
  const stand = (x: number, z: number, box: typeof PERSON, other: Thing): void => {
    const into = intoBox(gazeAt({ x, z, turn }, gaze), box)
    if (into !== null) nearer({ part: into, other, cell: cellAt(x, z, floor) })
  }
  if (!walking) for (const { who, person } of shop.people.values()) {
    const row = rows.get(who)
    if (row === undefined || motion.floor(row) !== floor) continue
    for (const one of cast?.together(row) ?? [row]) {
      const [x, z] = cast?.groundOf(one) ?? [motion.x[one], motion.z[one]]
      stand(x, z, PERSON, person.kind === 'owner' ? { owner: true } : { person: person.id })
    }
  }
  shop.dockCells.forEach((cell, i) => { if (shop.dock[i] && cell.floor === floor) stand(cell.col - 0.5, cell.row - 0.5, CRATE, { dock: true }) })
  // l'insegna è appesa al muro: chi deve camminare lì va accanto al suo muro
  if (!walking && sign.shape) for (const { x, y, z, turn, size } of sign.spots) {
    const half = (sign.wide * size) / 2, thick = (PANEL.thick * size) / 2, part = intoBox(gazeAt({ x, z, turn }, gaze), { minX: -half, maxX: half, minY: y, maxY: y + PANEL.high * size, minZ: -thick, maxZ: thick })
    if (size > 0 && part !== null) nearer({ part, other: { sign: true }, cell: cellAt(x, z, floor) })
  }
  const into = truck.now && truck.model && floor === 0 ? intoModel(gazeAt(truck.now, gaze), truck.model) : null
  if (truck.now && into) nearer({ part: into.part, other: { truck: true }, cell: besideTruck(truck.now, ...pointAt(gaze, into.part)) })
  return first
}

/** Il punto del terreno sotto uno sguardo, dopo una parte del suo cammino. */
const pointAt = ({ eye, ground }: Gaze, part: number): [x: number, z: number] => [eye.x + (ground.x - eye.x) * part, eye.z + (ground.z - eye.z) * part]

/** La cosa che si vede lì; sul pavimento la casella. `null` fuori dal terreno. */
export function thingUnder(gaze: Gaze, floor: number, around: Around): Thing | null {
  const hit = firstOf(gaze, floor, around, false), { furniture, play: { shop } } = around, { ground: { x, z } } = gaze
  if (hit && 'other' in hit) return hit.other
  // un clic sul tetto vale come uno sul negozio vuoto (SC-03)
  if (hit && 'roof' in hit) return { cell: hit.roof }
  if (hit && 'wall' in hit) return { wall: hit.wall, side: hit.side }
  const id = hit ? furniture.all.get(hit.furniture)?.look.id : undefined
  if (hit && id !== undefined) return hit.shelf === null ? { furniture: id } : { furniture: id, shelf: hit.shelf }
  const cell = cellAt(x, z, floor), here = (one: Cell): boolean => one.col === cell.col && one.row === cell.row && one.floor === floor
  if (shop.dockCells.some(here)) return { dock: true }
  // davanti al piede di uno scaffale resta un pezzo della sua casella: è ancora lui. Marciapiedi e posti auto avranno una scheda dalla fase 2
  // (SC-59): fino ad allora un clic lì non aprirebbe niente, e sono solo pavimento (SC-35)
  for (const { look, at } of furniture.all.values()) {
    if (getFurniture(look.model).stands === 'floor' && look.place.floor === floor && Math.abs(x - at.x) <= at.width / 2 && Math.abs(z - at.z) <= at.depth / 2) return { furniture: look.id }
  }
  return onGrid(cell) ? { cell } : null
}

/** Dove mandare il proprietario con un clic destro (SC-38): la casella del pavimento, dell'arredo che si vede lì, o accanto al muro o al camion. */
export function cellUnder(gaze: Gaze, floor: number, around: Around): Cell | null {
  const hit = firstOf(gaze, floor, around, true), { ground } = gaze
  if (hit && 'roof' in hit) return null
  const cell = !hit ? cellAt(ground.x, ground.z, floor) : 'other' in hit ? hit.cell : 'wall' in hit ? besideWall(hit.wall, hit.side).cell : null
  if (cell) return onGrid(cell) ? cell : null
  const look = hit && 'furniture' in hit ? around.furniture.all.get(hit.furniture)?.look : undefined
  if (!hit || !look) return null
  const [x, z] = pointAt(gaze, hit.part), away = ({ col, row }: Cell): number => Math.hypot(col - 0.5 - x, row - 0.5 - z)
  return cellsOf(look.place, getFurniture(look.model)).reduce((best, one) => (away(one) < away(best) ? one : best))
}
