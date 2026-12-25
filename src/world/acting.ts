// Che movimento fa ogni persona, e a che punto è (docs/tecnica/negozio-3d.md, 7.4 e 7.5). Le regole dicono l'azione, qui si sceglie la posa.
// Calcolo puro: a ogni fotogramma scrive pochi numeri a persona, e non nasce nessun oggetto.
import motions from '../shared/motions.json'
import { ACTION } from '../shared/frame'
import type { Motion as Entry } from '../shared/motions'
import type { Clip } from './model'

const MOTIONS = motions as unknown as Readonly<Record<string, Entry>>

/** In quanto si passa da un movimento all'altro, in secondi. */
const BLEND = 0.16
/** Fra quante volte la velocità naturale può andare un gesto. */
const MOST_TIMES = 40

/** Quante volte si ripete un gesto in `seconds`, e dove finisce l'ultimo: la velocità resta il più vicino possibile a quella naturale. */
export function timesIn(seconds: number, motion: Entry): { readonly count: number; readonly until: number } {
  const stop = motion.canStopAt ?? 1
  if (motion.times !== 'many') return { count: 1, until: speedOff(seconds, motion.seconds) > 0 ? stop : 1 }
  let best = { count: 1, until: 1 }, nearest = Infinity
  for (let count = 1; count <= MOST_TIMES; count++) {
    for (const until of [1, stop]) {
      const off = Math.abs(speedOff(seconds, motion.seconds * (count - 1 + until)))
      // a parità, meglio finire il gesto
      if (off < nearest - 1e-9) { nearest = off; best = { count, until } }
    }
    if (motion.seconds * count > seconds * 2) break
  }
  return best
}
/** Sopra zero: bisogna andare più svelti del naturale. */
const speedOff = (seconds: number, natural: number): number => Math.log(natural / Math.max(seconds, 1e-3))

/** A che punto del gesto si è, da 0 a 1, quando è passata la parte `part` del tempo dato dalle regole. */
export function gesturePoint(part: number, seconds: number, motion: Entry): number {
  const { count, until } = timesIn(seconds, motion), passed = Math.min(1, Math.max(0, part)) * (count - 1 + until)
  return passed >= count - 1 ? passed - (count - 1) : passed % 1
}

/** Di quanto è aperta l'anta in un punto del gesto. */
export function doorAt(point: number, motion: Entry): number {
  if (!motion.door) return 0
  const [starts, open, closes, shut] = motion.door, ease = (part: number): number => { const t = Math.min(1, Math.max(0, part)); return t * t * (3 - 2 * t) }
  return point < closes ? ease((point - starts) / (open - starts)) : 1 - ease((point - closes) / (shut - closes))
}

/** Le due pose di ogni persona, mescolate: quella che esce resta ferma, quella che entra parte. */
export class Acting {
  /** La posa di prima e quella di adesso: il numero intero è la riga, la parte dopo la virgola quanto manca alla prossima. */
  before = new Float32Array(0)
  now = new Float32Array(0)
  /** Quanto conta quella di adesso, da 0 a 1. */
  weight = new Float32Array(0)
  private names: (string | null)[] = []

  constructor(private readonly clips: Readonly<Record<string, Clip>>) {}

  /** Il primo fra questi movimenti che c'è davvero nel file. */
  has(...names: readonly string[]): string { return names.find((name) => Object.hasOwn(this.clips, name)) ?? Object.keys(this.clips)[0] }

  /** `point`: a che punto è il movimento, da 0 a 1. */
  play(row: number, name: string, point: number, seconds: number): void {
    if (row >= this.names.length) this.grow(row + 1)
    const clip = this.clips[name], line = clip.first + Math.min(1, Math.max(0, point)) * (clip.last - clip.first), last = this.names[row]
    if (last === null) this.weight[row] = 1
    else if (last !== name) {
      this.before[row] = this.now[row]
      this.weight[row] = 0
    } else this.weight[row] = Math.min(1, this.weight[row] + seconds / BLEND)
    this.names[row] = name
    this.now[row] = line
  }
  /** Chi entra non deve partire dalla posa di chi aveva la riga prima di lui. */
  forget(row: number): void { if (row < this.names.length) this.names[row] = null }

  private grow(rows: number): void {
    const size = Math.max(32, rows * 2), bigger = (old: Float32Array): Float32Array<ArrayBuffer> => { const next = new Float32Array(size); next.set(old); return next }
    this.before = bigger(this.before); this.now = bigger(this.now); this.weight = bigger(this.weight)
    while (this.names.length < size) this.names.push(null)
  }
}

/** Che cosa ha in mano, per scegliere il movimento. */
export type Load = 'nothing' | 'both-hands'
/** Il movimento di chi cammina o sta fermo; i gesti dipendono dall'arredo, e li sceglie chi lo conosce. */
export function movementFor(action: number, load: Load): readonly string[] {
  const walks = action === ACTION.walk || action === ACTION.run
  if (load === 'both-hands') return walks ? ['carry', 'walk'] : ['carry_idle', 'idle']
  return walks ? action === ACTION.run ? ['run', 'walk'] : ['walk'] : ['idle']
}
export const motionOf = (name: string): Entry | null => (Object.hasOwn(MOTIONS, name) ? MOTIONS[name] : null)
