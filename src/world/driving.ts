// Come si muove il camion (docs/tecnica/negozio-3d.md, 4.5). Le regole dicono per quali punti passa, e a che ora comincia e finisce il viaggio:
// qui la svolta diventa una curva, e la velocità cambia come quella di un camion vero. Calcolo puro, e senza memoria: ogni istante dice da
// solo dove sta, quindi è lo stesso anche dopo uno stato completo chiesto a metà strada.
import { TRUCK_STOP, TRUCK_WAY } from '../catalog'
import type { Drive } from '../catalog'
import type { Cell } from '../shared/basics'
import { ACTION } from '../shared/frame'
import { cellAt, fromGround, toGround } from './grid'
import type { Motion } from './motion'

/** Il camion in un istante. */
export interface Driving {
  /** Il suo centro, e da che parte guarda: 0 a sud, un quarto di giro a est. */
  readonly x: number; readonly z: number; readonly turn: number
  /** Quanta strada hanno fatto le ruote, in metri: cala quando va all'indietro. */
  readonly rolled: number
  /** Di quanto sono girate le ruote davanti, in radianti: più di zero se il muso va verso est. */
  readonly steer: number
  /** Quanto sono aperte le porte, da 0 a 1. */
  readonly open: number
}

/** Quanto è largo e lungo senza gli specchi, e quanto è alto. */
export const SIZE = { width: 2.1, length: 6.3, high: 2.8 } as const
/** Quanto sta dietro al centro l'asse di dietro, in metri: è lui che segue la via, e il davanti gli va dietro sterzando (modelli.md, 3.2). */
export const AXLE = 1.74
/** Da un asse all'altro. */
const BETWEEN = 4.02
/** Metri al secondo: sulla strada 50 all'ora, in curva 14, all'indietro poco più che a piedi. */
const ROAD = 13.9, BEND = 4, BACK = 3
/** In quanti metri frena arrivando, in quanti si ferma allo scarico, e in quanti riprende velocità quando se ne va. */
const BRAKES = 36, STOPS = 5.5, SPEEDS_UP = 48
/** Le porte si aprono e si chiudono così, in secondi; e tanto sta fermo fra la retromarcia e la marcia avanti. */
const DOORS = 1, GEAR = 0.5

// ------------------------------------------------------------ la via
const WEST = -Math.PI / 2, QUARTER = Math.PI / 2
/** Da dove a dove si allarga la curva, in metri prima e dopo l'incrocio delle due vie. Più larga taglierebbe il prato all'angolo. */
const WIDE = 8
/** Comincia piano e finisce piano: da 0 a 1. */
const soft = (part: number): number => { const u = Math.min(1, Math.max(0, part)); return u * u * (3 - 2 * u) }
/** I punti della curva, di lunghezza 1. Lo sterzo gira un po' alla volta e poi torna dritto: con un arco di cerchio il muso scatterebbe. */
const STEPS = 200
const CURVE = (() => {
  const points: { readonly on: number; readonly aside: number }[] = [{ on: 0, aside: 0 }]
  for (let i = 0; i < STEPS; i++) {
    const angle = QUARTER * soft((i + 0.5) / STEPS), { on, aside } = points[i]
    points.push({ on: on + Math.cos(angle) / STEPS, aside: aside + Math.sin(angle) / STEPS })
  }
  return points
})()
const LONG = WIDE / CURVE[STEPS].on

const [{ from: START, to: CORNER }] = TRUCK_WAY.comes, END = TRUCK_WAY.goes[TRUCK_WAY.goes.length - 1].to
/** Quanta strada fa l'asse di dietro: prima della curva, dalla curva fino a dove si ferma, e poi via lungo la strada. */
const BEFORE = START.x + AXLE - (CORNER.x + WIDE), INTO = LONG + CORNER.z - WIDE - (TRUCK_STOP.z + AXLE), AWAY = CORNER.x + WIDE - (END.x + AXLE)

/**
 * Il posto dopo `road` metri, contati da dove comincia la curva: prima è sulla strada, poi curva ed entra. `past`: non curva, tira dritto.
 * All'indietro esce per la stessa curva da cui è entrato: la coda va verso est, e il muso resta verso ovest, che è dove deve andare.
 */
function placeAt(road: number, past: boolean): Pick<Driving, 'x' | 'z' | 'turn' | 'steer'> {
  const done = past ? 0 : Math.min(1, Math.max(0, road / LONG)), at = done * STEPS, i = Math.min(STEPS - 1, Math.floor(at)), part = at - i
  const on = (CURVE[i].on + (CURVE[i + 1].on - CURVE[i].on) * part) * LONG, aside = (CURVE[i].aside + (CURVE[i + 1].aside - CURVE[i].aside) * part) * LONG
  // quanto gira a ogni metro lo dice la curva, e lo sterzo è quello che serve per girare così
  const turn = WEST - QUARTER * soft(done), steer = -Math.atan((BETWEEN * QUARTER * 6 * done * (1 - done)) / LONG), before = past ? road : Math.min(0, road), after = past ? 0 : Math.max(0, road - LONG)
  return { x: CORNER.x + WIDE - before - on + Math.sin(turn) * AXLE, z: CORNER.z - aside - after + Math.cos(turn) * AXLE, turn, steer }
}

// ------------------------------------------------------------ la velocità
/** Un pezzo di viaggio: quanto dura, quanta strada fa e con che velocità comincia. */
interface Stretch { readonly seconds: number; readonly long: number; readonly from: number }
const drive = (long: number, from: number, to: number): Stretch => ({ seconds: (2 * long) / (from + to), long, from })
const wait = (seconds: number): Stretch => ({ seconds, long: 0, from: 0 })
const lasting = (plan: readonly Stretch[]): number => plan.reduce((sum, { seconds }) => sum + seconds, 0)

/** Viene dalla strada, frena, curva ed entra rallentando; le porte le apre prima dell'ora giusta, così i colli scendono subito. */
const COMES = [drive(BEFORE - BRAKES, ROAD, ROAD), drive(BRAKES, ROAD, BEND), drive(INTO - STOPS, BEND, BEND), drive(STOPS, BEND, 0), wait(DOORS)]
/** Chiude le porte, esce all'indietro, si ferma un momento e se ne va. */
const GOES = [wait(DOORS), drive(3, 0, BACK), drive(INTO - 6, BACK, BACK), drive(3, BACK, 0), wait(GEAR), drive(SPEEDS_UP, 0, ROAD), drive(AWAY - SPEEDS_UP, ROAD, ROAD)]

/**
 * Quanta strada ha fatto dopo `time` secondi. La velocità passa da una all'altra un po' piano e un po' dritta. *Perché non solo piano:* gli
 * ultimi centimetri durerebbero quasi un secondo, e sembrerebbe scivolare.
 */
function roadAfter(plan: readonly Stretch[], time: number): number {
  let road = 0, left = time
  for (const { seconds, long, from } of plan) {
    if (left < seconds) {
      const part = Math.max(0, left / seconds), change = long / seconds - from
      return road + (from * part + change * (part ** 2 / 2 + part ** 3 - part ** 4 / 2)) * seconds
    }
    road += long
    left -= seconds
  }
  return road
}

/** Il camion dopo una parte del suo viaggio, da 0 a 1. */
export function drivingAfter(way: keyof typeof TRUCK_WAY, part: number): Driving {
  if (way === 'comes') {
    const all = lasting(COMES), time = part * all, road = roadAfter(COMES, time) - BEFORE
    return { ...placeAt(road, false), rolled: road, open: soft((time - all + DOORS) / DOORS) }
  }
  const time = part * lasting(GOES), gone = roadAfter(GOES, time), road = Math.abs(gone - INTO)
  return { ...placeAt(road, gone > INTO), rolled: road, open: 1 - soft(time / DOORS) }
}

// ------------------------------------------------------------ dai tratti
const SECOND = 1000
const seconds = (way: readonly Drive[]): number => way.reduce((sum, { lasts }) => sum + lasts, 0) / SECOND
const close = (a: number, b: number): boolean => Math.abs(a - b) < 0.01

/** Un viaggio del camion, e da quanti secondi è cominciato. */
export interface Journey { readonly way: keyof typeof TRUCK_WAY; readonly since: number }
/** Dopo quanti secondi di viaggio è fermo allo scarico: poi apre solo le porte. */
export const STOPS_AFTER = seconds(TRUCK_WAY.comes) * (1 - DOORS / lasting(COMES))
/** Dopo quanti secondi di viaggio ha finito la retromarcia: poi se ne va lungo la strada. */
export const LEAVES_AFTER = seconds(TRUCK_WAY.goes) * (lasting(GOES.slice(0, 4)) / lasting(GOES))

/** Che viaggio sta facendo all'istante `time`: `row` è la sua riga nel movimento. I viaggi sono quelli del catalogo: il tratto dice quale, e da quando. */
export function journeyOf(motion: Motion, row: number, time: number): Journey | null {
  if (motion.action(row) !== ACTION.drive) return null
  const x = motion.restX(row), z = motion.restZ(row), turn = motion.restYaw(row)
  for (const way of ['comes', 'goes'] as const) {
    const legs = TRUCK_WAY[way], leg = legs.findIndex(({ from, to }) => close(to.x, x) && close(to.z, z) && close(Math.atan2(to.x - from.x, to.z - from.z), turn))
    if (leg >= 0) return { way, since: time - motion.start(row) + seconds(legs.slice(0, leg)) }
  }
  return null
}

/** Il camion all'istante `time`. */
export function drivingOf(motion: Motion, row: number, time: number): Driving {
  if (motion.action(row) !== ACTION.drive) return { x: motion.restX(row), z: motion.restZ(row), turn: motion.restYaw(row), rolled: INTO, steer: 0, open: 1 }
  const journey = journeyOf(motion, row, time)
  if (journey) return drivingAfter(journey.way, journey.since / seconds(TRUCK_WAY[journey.way]))
  // una via che non è nel catalogo: la segue com'è
  return { x: motion.x[row], z: motion.z[row], turn: motion.yaw[row], rolled: 0, steer: 0, open: 0 }
}

/**
 * La casella accanto al camion più vicina a un suo punto: di fianco, o dietro. Non quelle che copre lui, dove il proprietario sparirebbe, né
 * davanti: quando è fermo lì c'è il muro.
 */
export function besideTruck(now: Pick<Driving, 'x' | 'z' | 'turn'>, x: number, z: number): Cell {
  const at = fromGround(now, x, z), side = SIZE.width / 2 - Math.abs(at.x), behind = SIZE.length / 2 + at.z, step = 0.45
  const out = behind < side ? toGround(now, at.x, -SIZE.length / 2 - step) : toGround(now, Math.sign(at.x) * (SIZE.width / 2 + step), at.z)
  return cellAt(out.x, out.z, 0)
}
