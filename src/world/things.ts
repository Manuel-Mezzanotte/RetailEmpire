// Le cose del negozio con cui si parla alla pagina (docs/tecnica/formati.md, 11): se sono la stessa, dove stanno, che cosa se ne dice.
import { getFurniture, getStructure } from '../catalog'
import type { Cell, Edge } from '../shared/basics'
import { COLUMNS } from '../shared/basics'
import { TRUCK } from '../shared/frame'
import type { Thing, WorldEvent } from '../shared/world'
import type { Driving } from './driving'
import { SIZE, drivingOf } from './driving'
import type { Area } from './grid'
import { areaOf, edgeKey, edgeLine, edgesOf, landOf, standing } from './grid'
import type { Playback } from './playback'
import { CRATE } from './pointing'
import { isEntrance } from './walls'

export type About = Extract<WorldEvent, { is: 'over' }>['about']

export function sameThing(a: Thing | null, b: Thing | null): boolean {
  return nameOf(a) === nameOf(b)
}

/** Un nome per ogni cosa: due cose uguali hanno lo stesso. */
function nameOf(thing: Thing | null): string {
  if (!thing) return ''
  if ('furniture' in thing) return `furniture ${thing.furniture} ${thing.shelf ?? ''}`
  if ('person' in thing) return `person ${thing.person}`
  if ('wall' in thing) return `wall ${edgeKey(thing.wall)} ${thing.side}`
  if ('cell' in thing) return `cell ${thing.cell.floor} ${thing.cell.col} ${thing.cell.row}`
  if ('room' in thing) return `room ${thing.room}`
  if ('lot' in thing) return `lot ${thing.lot}`
  if ('ground' in thing) return `ground ${thing.ground}`
  if ('car' in thing) return `car ${thing.car}`
  return Object.keys(thing)[0]
}

/** Il camion dove lo si vede, che in curva non è sul suo tratto; `null` se non c'è. */
function truckOf({ motion, rows, clock }: Playback): Driving | null {
  const row = rows.get(TRUCK)
  return row === undefined ? null : drivingOf(motion, row, clock.time)
}

/** Il punto del pavimento in cui sta una cosa, e a che piano. `null` se non c'è più. */
export function whereIs(play: Playback, thing: Thing): { x: number; z: number; floor: number } | null {
  const { shop, motion, rows } = play
  const person = (slot: number | undefined): { x: number; z: number; floor: number } | null => {
    const row = slot === undefined ? undefined : rows.get(slot)
    return row === undefined ? null : { x: motion.x[row], z: motion.z[row], floor: motion.floor(row) }
  }
  if ('furniture' in thing) {
    const shown = shop.furnitureById(thing.furniture)
    return shown && { ...standing(shown.now.place, getFurniture(shown.now.model)), floor: shown.now.place.floor }
  }
  if ('person' in thing) return person(shop.personById(thing.person)?.who)
  if ('owner' in thing) return person(shop.owner()?.who)
  if ('truck' in thing) {
    const truck = truckOf(play)
    return truck && { x: truck.x, z: truck.z, floor: 0 }
  }
  if ('wall' in thing) {
    const line = edgeLine(thing.wall)
    return { x: (line.x1 + line.x2) / 2, z: (line.z1 + line.z2) / 2, floor: thing.wall.floor }
  }
  if ('cell' in thing) return { x: thing.cell.col - 0.5, z: thing.cell.row - 0.5, floor: thing.cell.floor }
  if ('dock' in thing) {
    const cells = shop.dockCells
    if (!cells.length) return null
    return { x: cells.reduce((sum, cell) => sum + cell.col - 0.5, 0) / cells.length, z: cells.reduce((sum, cell) => sum + cell.row - 0.5, 0) / cells.length, floor: 0 }
  }
  if (!('sign' in thing)) return null                            // non ancora: spese a terra, automobili, stanze, terreni
  // l'insegna sta sopra ogni ingresso: si va a quello più a sud. Una porta sullo scarico non ne ha
  const { structure } = shop, doors = structure.edges.filter(({ opens }) => opens).map(({ edge, piece }) => edgesOf(edge, getStructure(piece).width)).filter((edges) => isEntrance(structure, edges))
  if (!doors.length) return null
  const door = doors.reduce((best, edges) => (edges[0].row > best[0].row ? edges : best)).map(edgeLine), last = door[door.length - 1]
  return { x: (door[0].x1 + last.x2) / 2, z: (door[0].z1 + last.z2) / 2, floor: 0 }
}

/**
 * Quanto terreno copre una cosa, e quanto è alta in metri: `null` se non c'è più. Lo scarico sono tutte le sue caselle, alte quanto un collo.
 * Di chi cammina, di un muro, di una casella e dell'insegna basta il punto: contano come una persona in piedi.
 */
export function boxOf(play: Playback, thing: Thing): { area: Area; top: number } | null {
  const at = whereIs(play, thing)
  if (!at) return null
  if ('dock' in thing) {
    const cells = play.shop.dockCells, cols = cells.map(({ col }) => col), rows = cells.map(({ row }) => row)
    return { area: { minX: Math.min(...cols) - 1, maxX: Math.max(...cols), minZ: Math.min(...rows) - 1, maxZ: Math.max(...rows) }, top: CRATE.maxY }
  }
  const look = 'furniture' in thing ? play.shop.furnitureById(thing.furniture)?.now : undefined, truck = 'truck' in thing ? truckOf(play) : null
  const { width, depth, top } = look ? { ...standing(look.place, getFurniture(look.model)), top: getFurniture(look.model).height / 1000 } : truck ? { ...spanOf(truck.turn), top: SIZE.high } : { width: 0.8, depth: 0.8, top: 1.8 }
  return { area: { minX: at.x - width / 2, maxX: at.x + width / 2, minZ: at.z - depth / 2, maxZ: at.z + depth / 2 }, top }
}

/** Ciò che prende «Tutto il negozio»: le stanze e lo scarico con un po' d'aria intorno, e il camion finché è fermo a scaricare. */
export function wholeOf(play: Playback): Area {
  const { rooms, lots } = play.shop.structure, cells: Cell[] = []
  rooms[0]?.forEach((room, number) => { if (room) cells.push({ col: (number % COLUMNS) + 1, row: Math.floor(number / COLUMNS) + 1, floor: 0 }) })
  const { minX, maxX, minZ, maxZ } = areaOf(cells) ?? landOf(lots), shop = { minX: minX - 1, maxX: maxX + 1, minZ: minZ - 1, maxZ: maxZ + 2 }
  // con le porte aperte è fermo: in viaggio la vista gli correrebbe dietro lungo la strada
  const truck = truckOf(play)?.open ? boxOf(play, { truck: true })?.area : null
  return truck ? { minX: Math.min(shop.minX, truck.minX), maxX: Math.max(shop.maxX, truck.maxX), minZ: Math.min(shop.minZ, truck.minZ), maxZ: Math.max(shop.maxZ, truck.maxZ) } : shop
}

/** Quanto è largo da ovest a est, e profondo da nord a sud, il camion girato così. */
function spanOf(turn: number): { width: number; depth: number } {
  const cos = Math.abs(Math.cos(turn)), sin = Math.abs(Math.sin(turn))
  return { width: SIZE.width * cos + SIZE.length * sin, depth: SIZE.width * sin + SIZE.length * cos }
}

/** Il pezzo di muro che copre un bordo, anche se comincia più a nord o più a ovest. */
export function pieceAt(play: Playback, edge: Edge): Playback['shop']['structure']['edges'][number] | null {
  for (const piece of play.shop.structure.edges) {
    const at = piece.edge, wide = getStructure(piece.piece).width ?? 1
    if (at.floor !== edge.floor || at.side !== edge.side) continue
    const along = at.side === 'north' ? edge.col - at.col : edge.row - at.row, across = at.side === 'north' ? edge.row - at.row : edge.col - at.col
    if (across === 0 && along >= 0 && along < wide) return piece
  }
  return null
}

/** Che cosa dire di una cosa a chi ci passa sopra con il mouse. */
export function aboutOf(play: Playback, thing: Thing | null): About {
  if (!thing) return null
  if ('furniture' in thing) return play.shop.furnitureById(thing.furniture)?.now ?? null
  if ('wall' in thing) {
    const piece = pieceAt(play, thing.wall)
    return piece && { piece: piece.piece }
  }
  if ('dock' in thing) return { crates: play.shop.dock.filter(Boolean).length }
  if ('truck' in thing) return { aboard: play.shop.cargo.length }
  return null
}

/** Se di una cosa si direbbe lo stesso. Un arredo che cambia arriva come un oggetto nuovo: finché è lo stesso non serve guardarci dentro. */
export const sameAbout = (a: About, b: About): boolean => a === b || JSON.stringify(a) === JSON.stringify(b)

/** In `floorTints`, una casella mai dipinta. */
export const UNPAINTED = 255
