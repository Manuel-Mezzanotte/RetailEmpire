// Dove stanno un'icona e un incasso sopra un arredo (docs/tecnica/negozio-3d.md, 4.5): appena sopra, e di lato quel tanto che serve a non stare
// sopra la testa di nessuno (AS-83). Conti sui punti dello schermo, senza three.js.
import { getFurniture } from '../catalog'
import type { StandingFurniture } from './furniture'
import { toGround } from './grid'
import type { ToScreen } from './signs'

/** Una persona ferma: il punto del pavimento sotto il suo corpo, e la sua statura rispetto a quella di tutti. */
export interface Stander { readonly x: number; readonly z: number; readonly size: number }
/** Una testa sullo schermo, con l'aria che le si lascia sopra: `x` è il suo mezzo, `half` la sua metà. */
export interface Head { readonly x: number; readonly half: number; readonly top: number; readonly bottom: number }
/** Un cartoncino da mettere: metà della sua larghezza, e fra quali altezze sta. */
export interface Room { readonly half: number; readonly top: number; readonly bottom: number }

/** Una testa con il cappello, in metri: metà larghezza, dal mento alla cima; e quanta aria le resta sopra. *Perché l'aria:* lì un cartoncino sembrerebbe suo. */
const HEAD = { half: 0.27, chin: 1.15, top: 1.7, air: 0.3 }
/** Quanto resta fra una testa e un cartoncino, e di quanto ci si scosta di lato al massimo: punti dello schermo. Più in là non sembrerebbe più suo. */
const GAP = 2, FARTHEST = 90
/** Chi serve e chi paga stanno in mezzo alla cassa, uno davanti e uno dietro, a mezzo metro dal suo bordo. */
const BESIDE = 0.5
/** Dove stanno lo schermo di una cassa e il cubo con il suo numero: verso il fianco destro, uno per parte. In metri dal mezzo. */
const SCREEN = { from: 0.24, to: 0.48, deep: 0.48 }

export const headOf = ({ x, z, size }: Stander, toScreen: ToScreen, scale: number): Head => {
  const top = toScreen(x, HEAD.top * size, z)
  return { x: top.x, half: HEAD.half * size * scale, top: top.y - HEAD.air * scale, bottom: toScreen(x, HEAD.chin * size, z).y }
}

/**
 * Un punto sopra un arredo, sullo schermo. `clear`: l'altezza da cui non si copre più niente di lui. `posts`: dove si sta di solito, anche se
 * adesso non c'è nessuno.
 */
export interface Above { readonly x: number; readonly y: number; readonly clear: number; readonly posts: readonly Stander[] }

/**
 * Il punto più alto di un arredo, in mezzo; di una cassa, il suo schermo. `high`: quanto è alto ciò che si vede, se non è l'arredo intero.
 * *Perché i due posti della cassa contano sempre:* chi serve va e viene, e il cartoncino si sposterebbe ogni volta.
 */
export function above({ at, look: { model } }: Pick<StandingFurniture, 'at' | 'look'>, toScreen: ToScreen, high?: number): Above {
  const { category, depth, height } = getFurniture(model), top = high ?? height / 1000, middle = toScreen(at.x, top, at.z)
  if (category !== 'checkouts' || high !== undefined) return { ...middle, clear: middle.y, posts: [] }
  const corners = [SCREEN.from, SCREEN.to].flatMap((right) => [1, -1].map((side) => { const { x, z } = toGround(at, right, side * SCREEN.deep); return toScreen(x, top, z) }))
  const mean = (of: 'x' | 'y'): number => corners.reduce((sum, corner) => sum + corner[of], 0) / corners.length
  return { x: mean('x'), y: mean('y'), clear: Math.min(...corners.map(({ y }) => y)), posts: [1, -1].map((side) => ({ ...toGround(at, 0, side * (depth / 2 + BESIDE)), size: 1 })) }
}

/** Di quanto ci si scosta, a destra e in su. */
export interface Shift { readonly right: number; readonly up: number }
const HERE: Shift = { right: 0, up: 0 }

/**
 * Di quanto scostarsi, il meno possibile, per non stare sopra nessuna di queste teste. Dove di lato non c'è posto, per esempio fra chi serve e
 * chi paga visti da lontano, si sale sopra di loro.
 */
export function aside(x: number, { half, top, bottom }: Room, heads: readonly Head[]): Shift {
  const around = heads.filter((head) => Math.abs(head.x - x) < FARTHEST + half + head.half + GAP && head.top < bottom && head.bottom > top - FARTHEST)
  // in su solo se di lato non si può
  const cost = ({ right, up }: Shift): number => Math.abs(right) + up * FARTHEST
  let best: Shift | null = null
  for (const up of [0, ...around.map((head) => bottom - head.top)]) {
    if (up > FARTHEST) continue
    const busy = around.filter((head) => head.top < bottom - up && head.bottom > top - up).map((head) => { const away = half + head.half + GAP; return [head.x - x - away, head.x - x + away] as const })
    for (const right of [0, ...busy.flat()]) {
      if (Math.abs(right) > FARTHEST || !busy.every(([from, to]) => right <= from || right >= to)) continue
      const shift = right || up ? { right, up } : HERE
      if (!best || cost(shift) < cost(best)) best = shift
    }
    if (best === HERE) break
  }
  return best ?? HERE
}

/** Quanto aspetta prima di tornare al suo posto, dopo che chi lo faceva scostare se n'è andato; in quanto tempo scivola; e che salto si nota, in punti. */
const WAITS = 0.8, SLIDES = 0.12, JUMP = 5, ARRIVED = 0.25

/**
 * Un cartoncino che si scosta da chi si ferma lì. Chi passa non lo muove, e quando la vista gira segue l'arredo senza ritardo: scivola solo se
 * cambia lato. *Perché:* un'icona che trema si nota più di un'icona che copre una testa per un attimo.
 */
export class Aside {
  private goal: Shift | null = null
  /** Quanto manca ad arrivarci. */
  private readonly lag = { right: 0, up: 0 }
  /** Da quanto tempo potrebbe tornare al suo posto. `null`: è già lì. */
  private free: number | null = null

  /** Di quanto sta scostato in questo fotogramma. `posts`: le teste che contano sempre; `people`: quelle di chi adesso è fermo. */
  place(x: number, room: Room, posts: readonly Head[], people: readonly Head[], seconds: number, calm: boolean): Shift {
    const { lag, goal: before } = this, usual = aside(x, room, posts)
    const clear = aside(x + usual.right, { ...room, top: room.top - usual.up, bottom: room.bottom - usual.up }, people) === HERE
    if (!clear) this.free = 0
    else if (this.free !== null && (this.free += seconds) >= WAITS) this.free = null
    const goal = this.free === null ? usual : (clear && before) || aside(x, room, [...posts, ...people])
    this.goal = goal
    for (const to of ['right', 'up'] as const) {
      if (before && Math.abs(goal[to] - before[to]) > JUMP) lag[to] += before[to] - goal[to]
      lag[to] *= Math.exp(-seconds / SLIDES)
      if (calm || Math.abs(lag[to]) < ARRIVED) lag[to] = 0
    }
    return { right: goal.right + lag.right, up: goal.up + lag.up }
  }
  /** Sta ancora scivolando, o aspettando di tornare. */
  get moving(): boolean { return this.lag.right !== 0 || this.lag.up !== 0 || !!this.free }
}
