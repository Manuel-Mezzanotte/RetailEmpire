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

/** La parte che si ripete: tutto il gesto, oppure quella di mezzo se davanti c'è un'anta. */
const lapOf = ({ repeat }: Entry): readonly [from: number, to: number] => repeat ?? [0, 1]
/** Quanto è lungo un gesto ripetuto, contando in gesti interi. */
const lengthOf = (count: number, until: number, motion: Entry): number => { const [from, to] = lapOf(motion); return until + (count - 1) * (to - from) }

/** Quante volte si ripete un gesto in `seconds`, e dove finisce l'ultimo: la velocità resta il più vicino possibile a quella naturale. */
export function timesIn(seconds: number, motion: Entry): { readonly count: number; readonly until: number } {
  const stop = motion.canStopAt ?? 1
  if (motion.times !== 'many') return { count: 1, until: speedOff(seconds, motion.seconds) > 0 ? stop : 1 }
  let best = { count: 1, until: 1 }, nearest = Infinity
  for (let count = 1; count <= MOST_TIMES; count++) {
    for (const until of [1, stop]) {
      const off = Math.abs(speedOff(seconds, motion.seconds * lengthOf(count, until, motion)))
      // a parità, meglio finire il gesto
      if (off < nearest - 1e-9) { nearest = off; best = { count, until } }
    }
    if (motion.seconds * lengthOf(count, stop, motion) > seconds * 2) break
  }
  return best
}
/** Sopra zero: bisogna andare più svelti del naturale. */
const speedOff = (seconds: number, natural: number): number => Math.log(natural / Math.max(seconds, 1e-3))

/** A che punto del gesto si è, da 0 a 1, quando è passata la parte `part` del tempo dato dalle regole. */
export function gesturePoint(part: number, seconds: number, motion: Entry, { count, until } = timesIn(seconds, motion)): number {
  const passed = Math.min(1, Math.max(0, part)) * lengthOf(count, until, motion), [from, to] = lapOf(motion), after = passed - to, turns = Math.floor(after / (to - from))
  if (count === 1 || after <= 0) return passed
  return turns >= count - 1 ? passed - (count - 1) * (to - from) : from + after - turns * (to - from)
}
/** Quante volte la mano ha già toccato il ripiano, a quel punto. */
export function touchesBy(part: number, motion: Entry, { count, until }: ReturnType<typeof timesIn>): number {
  const [from, to] = lapOf(motion), after = Math.min(1, Math.max(0, part)) * lengthOf(count, until, motion) - (motion.touch ?? 1)
  return after < 0 ? 0 : Math.min(count, 1 + Math.floor(after / (to - from) + 1e-9))
}

/** Le famiglie di gesti che esistono a tre altezze (docs/tecnica/modelli.md, 8.5). */
export type Reach = 'take' | 'door_left' | 'door_right' | 'lift'
const LEVELS = ['low', 'mid', 'high'] as const
/** A che altezza si ferma il palmo, dove `motions.json` non lo dice ancora. */
const PALM = { low: 0.36, mid: 0.95, high: 1.59 }
/** I due gesti di una famiglia fra cui sta un'altezza, e quanto conta il secondo; `null` se nel file non ce n'è nessuno. */
export function reachFor(family: Reach, height: number, has: (name: string) => boolean): { readonly name: string; readonly other: string | null; readonly share: number } | null {
  const steps = LEVELS.flatMap((level) => {
    const name = `${family}_${level}`, entry = motionOf(name)
    return entry && has(name) ? [{ name, at: (entry as Entry & { readonly height?: number }).height ?? PALM[level] }] : []
  }).sort((a, b) => a.at - b.at)
  if (!steps.length) return null
  const above = steps.findIndex(({ at }) => at >= height)
  if (above <= 0) return { name: (above < 0 ? steps[steps.length - 1] : steps[0]).name, other: null, share: 0 }
  const low = steps[above - 1], high = steps[above], share = (height - low.at) / (high.at - low.at)
  return share > 0.5 ? { name: high.name, other: low.name, share: 1 - share } : { name: low.name, other: share ? high.name : null, share }
}

/** Di quanto è aperta l'anta in un punto del gesto. */
export function doorAt(point: number, motion: Entry): number {
  if (!motion.door) return 0
  const [starts, open, closes, shut] = motion.door, ease = (part: number): number => { const t = Math.min(1, Math.max(0, part)); return t * t * (3 - 2 * t) }
  return point < closes ? ease((point - starts) / (open - starts)) : 1 - ease((point - closes) / (shut - closes))
}

/** Le due pose di ogni persona, mescolate: quella che esce resta ferma, quella che entra parte. Finito il passaggio, la prima serve a prendere all'altezza giusta. */
export class Acting {
  /** Le due pose: il numero intero è la riga, la parte dopo la virgola quanto manca alla prossima. */
  before = new Float32Array(0)
  now = new Float32Array(0)
  /** Quanto conta quella di adesso, da 0 a 1. */
  weight = new Float32Array(0)
  /** A che punto è il passaggio dal movimento di prima. */
  private blend = new Float32Array(0)
  private names: (string | null)[] = []

  constructor(private readonly clips: Readonly<Record<string, Clip>>) {}

  /** Se un movimento c'è davvero nel file. */
  readonly knows = (name: string): boolean => Object.hasOwn(this.clips, name)
  /** Il primo fra questi movimenti che c'è davvero nel file. */
  has(...names: readonly string[]): string { return names.find(this.knows) ?? Object.keys(this.clips)[0] }

  /** La riga di una posa: `point` va da 0 a 1. */
  line(name: string, point: number): number {
    const { first, last } = this.clips[name]
    return first + Math.min(1, Math.max(0, point)) * (last - first)
  }

  /** `point`: a che punto è il movimento, da 0 a 1. `other` e `share`: lo stesso gesto a un'altra altezza, e quanto conta. */
  play(row: number, name: string, point: number, seconds: number, other: string | null = null, share = 0): void {
    if (row >= this.names.length) this.grow(row + 1)
    const last = this.names[row]
    if (last === null) this.blend[row] = 1
    else if (last !== name) {
      this.before[row] = this.now[row]
      this.blend[row] = 0
    } else this.blend[row] = Math.min(1, this.blend[row] + seconds / BLEND)
    this.names[row] = name
    this.now[row] = this.line(name, point)
    this.weight[row] = this.blend[row]
    if (this.blend[row] < 1 || !other) return
    this.before[row] = this.line(other, point)
    this.weight[row] = 1 - share
  }
  /** Chi entra non deve partire dalla posa di chi aveva la riga prima di lui. */
  forget(row: number): void { if (row < this.names.length) this.names[row] = null }

  private grow(rows: number): void {
    const size = Math.max(32, rows * 2), bigger = (old: Float32Array): Float32Array<ArrayBuffer> => { const next = new Float32Array(size); next.set(old); return next }
    this.before = bigger(this.before); this.now = bigger(this.now); this.weight = bigger(this.weight); this.blend = bigger(this.blend)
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
