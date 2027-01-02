// Che movimento fa ogni persona, e a che punto è (docs/tecnica/negozio-3d.md, 7.4 e 7.5). Le regole dicono l'azione, qui si sceglie la posa.
// Calcolo puro: a ogni fotogramma scrive pochi numeri a persona, e non nasce nessun oggetto.
import motions from '../shared/motions.json'
import { ACTION } from '../shared/frame'
import type { Motion as Entry } from '../shared/motions'
import type { Clip } from './model'

const MOTIONS = motions as unknown as Readonly<Record<string, Entry>>

/** In quanto si passa da un movimento all'altro, in secondi; e al massimo, se le mani hanno tanta strada: non vanno mai più svelte di così, in metri al secondo. */
const BLEND = 0.16, LONGEST = 0.32, HAND = 2.2
/** Più piano di così sembra al rallentatore: piuttosto si finisce prima e si aspetta. Più svelto non si va mai (decisione 65). */
const SLOWEST = 0.8, QUICKEST = 1.15
/** Un gesto ci sta anche se gli manca così poco, in parti del suo tempo. */
const NEARLY = 0.025
const MOST_TIMES = 40
/** Chi prende più pezzi uguali tiene la mano sul ripiano e ne toglie uno ogni tanto; ogni volta il gesto torna indietro di poco. In secondi. */
export const EACH_PIECE = 0.25
const DIP = 0.18

/** La parte che si ripete: tutto il gesto, oppure quella di mezzo se davanti c'è un'anta. */
const lapOf = ({ repeat }: Entry): readonly [from: number, to: number] => repeat ?? [0, 1]
/** Quanto è lungo un gesto ripetuto, contando in gesti interi. */
const lengthOf = (count: number, until: number, motion: Entry): number => { const [from, to] = lapOf(motion); return until + (count - 1) * (to - from) }

/**
 * Come un gesto riempie il tempo dato dalle regole: quante volte si fa, dove finisce l'ultimo, quante volte la velocità naturale, e per quanti
 * secondi naturali la mano resta sul ripiano.
 */
export interface Timing { readonly count: number; readonly until: number; readonly speed: number; readonly hold: number }

/**
 * Si fanno tanti gesti quanti ne stanno al passo naturale, ma non più di `most`. Ciò che avanza li rallenta un po', poi si aspetta fermi.
 * `hold`: chi compra fa un gesto solo, e intanto toglie altri pezzi per tanti secondi. Solo chi lavora più svelto degli altri accelera, di
 * poco; con ancora meno tempo il gesto si taglia, non corre.
 */
export function timesIn(seconds: number, motion: Entry, hold?: number, most = MOST_TIMES): Timing {
  const lasts = (count: number, until: number): number => motion.seconds * lengthOf(count, until, motion) + (hold ?? 0), fits = (natural: number): boolean => natural <= seconds * (1 + NEARLY)
  // all'ultimo può mancare la coda, se così ce ne sta uno in più; ma chi ha aperto un'anta la richiude
  const least = motion.door ? 1 : motion.canStopAt ?? 1
  let count = 1
  if (hold === undefined && motion.times === 'many') while (count < most && fits(lasts(count + 1, least))) count++
  const until = fits(lasts(count, 1)) ? 1 : motion.canStopAt ?? 1
  return { count, until, speed: Math.min(QUICKEST, Math.max(SLOWEST, lasts(count, until) / Math.max(seconds, 1e-3))), hold: hold ?? 0 }
}

/** A che punto del gesto si è, da 0 a 1, dopo `passed` secondi. */
export function gesturePoint(passed: number, motion: Entry, { count, until, speed, hold }: Timing): number {
  const natural = Math.max(0, passed) * speed, touch = motion.touch ?? 1, held = natural - touch * motion.seconds
  if (held > 0 && held < hold) return touch + ((DIP / motion.seconds) * (1 - Math.cos((held / EACH_PIECE) * 2 * Math.PI))) / 2
  const at = Math.min((held > 0 ? natural - hold : natural) / motion.seconds, lengthOf(count, until, motion)), [from, to] = lapOf(motion)
  return at - lapAt(at, motion, count) * (to - from)
}
/** A quale presa si è, da 0, sapendo a che punto si è in tutto. */
function lapAt(at: number, motion: Entry, count: number): number {
  const [from, to] = lapOf(motion)
  return at <= to ? 0 : Math.min(count - 1, 1 + Math.floor((at - to) / (to - from)))
}
/** Quante volte la mano ha già toccato il ripiano. */
export function touchesBy(passed: number, motion: Entry, { count, speed }: Timing): number {
  const [from, to] = lapOf(motion), after = (Math.max(0, passed) * speed) / motion.seconds - (motion.touch ?? 1)
  return after < 0 ? 0 : Math.min(count, 1 + Math.floor(after / (to - from) + 1e-9))
}
/** Quale presa si sta facendo, da 0, dopo `passed` secondi. */
export const graspAt = (passed: number, motion: Entry, { count, speed }: Timing): number => lapAt((Math.max(0, passed) * speed) / motion.seconds, motion, count)
/** Dopo quanti secondi la mano tocca nella presa `grasp`, da 0. */
export function touchAt(grasp: number, motion: Entry, { speed }: Timing): number {
  const [from, to] = lapOf(motion)
  return (((motion.touch ?? 1) + grasp * (to - from)) * motion.seconds) / speed
}
/** Dopo quanti secondi la mano è libera, prima della presa `grasp`: all'inizio, o quando l'anta è aperta; poi quando è tornata indietro. */
export function freeAt(grasp: number, motion: Entry, { speed }: Timing): number {
  const [from, to] = lapOf(motion)
  return ((grasp ? to + (grasp - 1) * (to - from) : motion.door?.[1] ?? 0) * motion.seconds) / speed
}
/** Dopo quanti secondi chi compra toglie l'ennesimo pezzo, da 1. */
export const takenAt = (piece: number, motion: Entry, { speed }: Timing): number => ((motion.touch ?? 1) * motion.seconds + (piece - 1) * EACH_PIECE) / speed

/** Le famiglie di gesti che esistono a tre altezze (docs/tecnica/modelli.md, 8.5). */
export type Reach = 'take' | 'door_left' | 'door_right' | 'lift'
const LEVELS = ['low', 'mid', 'high'] as const
/** I due gesti di una famiglia fra cui sta un'altezza, e quanto conta il secondo; `null` se nel file non ce n'è nessuno. */
export function reachFor(family: Reach, height: number, has: (name: string) => boolean): { readonly name: string; readonly other: string | null; readonly share: number } | null {
  const steps = LEVELS.flatMap((level) => {
    const name = `${family}_${level}`, at = motionOf(name)?.height
    return at !== undefined && has(name) ? [{ name, at }] : []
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

/** Di quanto ci si sposta per arrivare a una cosa, in metri: verso est e verso sud. */
export interface Shift { readonly x: number; readonly z: number }
export const STILL: Shift = { x: 0, z: 0 }
const between = (from: Shift, to: Shift, part: number): Shift => {
  const t = Math.min(1, Math.max(0, part)), near = t * t * (3 - 2 * t)
  return { x: from.x + (to.x - from.x) * near, z: from.z + (to.z - from.z) * near }
}
/**
 * Di quanto è spostato il corpo dopo `passed` secondi, sapendo dove serve a ogni presa: al contatto è lì, prima ci va piano, poi va verso
 * la presa dopo, e alla fine torna. Davanti a un'anta che gira aspetta che sia aperta e torna prima che si chiuda: la testa le passa a due
 * centimetri. `rest`: dove sta andando.
 */
export function shiftAt(passed: number, motion: Entry, { count, until, speed, hold }: Timing, shifts: readonly Shift[]): { readonly now: Shift; readonly rest: Shift } {
  const { seconds, door, touch = 1 } = motion, natural = passed * speed, [from, to] = lapOf(motion)
  let since = (door ? door[1] : 0) * seconds, at = STILL
  for (let grasp = 0; grasp < count; grasp++) {
    const next = (touch + grasp * (to - from)) * seconds, rest = shifts[grasp] ?? STILL
    if (natural < next) return { now: between(at, rest, (natural - since) / (next - since)), rest: natural < since ? at : rest }
    // chi compra tiene la mano lì finché li ha tolti tutti
    since = next + hold
    at = rest
  }
  const ends = lengthOf(count, Math.min(until, door ? door[2] : 1), motion) * seconds + hold
  return natural < since ? { now: at, rest: at } : { now: between(at, STILL, (natural - since) / (ends - since)), rest: STILL }
}

/**
 * Le due pose di ogni persona, mescolate: quella che esce resta ferma, quella che entra parte. Finito il passaggio, la prima serve a prendere
 * all'altezza giusta. La posa non salta mai, nemmeno se si cambia idea a metà.
 */
export class Acting {
  /** Le due pose: il numero intero è la riga, la parte dopo la virgola quanto manca alla prossima. */
  before = new Float32Array(0)
  now = new Float32Array(0)
  /** Quanto conta quella di adesso, da 0 a 1. */
  weight = new Float32Array(0)
  /** A che punto è il passaggio dal movimento di prima. */
  private blend = new Float32Array(0)
  private lasts = new Float32Array(0)
  private names: (string | null)[] = []

  /** `apart`: quanto è lontana la mano fra due pose, in metri. */
  constructor(private readonly clips: Readonly<Record<string, Clip>>, private readonly apart: (from: number, to: number) => number = () => 0) {}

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
    const last = this.names[row], line = this.line(name, point)
    // il passaggio va da 0 a 1; da 1 a 2 entra piano l'altra altezza
    if (last === null) {
      this.blend[row] = 2
      // anche senza un passaggio una durata ci vuole: in pausa i secondi sono zero, e zero diviso zero lo farebbe sparire
      this.lasts[row] = BLEND
    }
    else if (last !== name) {
      // se le pose sono già due non c'è posto per una terza: prima si torna alla più vicina delle due
      if (this.weight[row] < 0.5) {
        const nearer = this.before[row]
        this.before[row] = this.now[row]
        this.now[row] = nearer
        this.weight[row] = 1 - this.weight[row]
      }
      this.weight[row] = Math.min(1, this.weight[row] + seconds / BLEND)
      if (this.weight[row] < 1) return
      this.before[row] = this.now[row]
      this.blend[row] = 0
      this.lasts[row] = Math.min(LONGEST, Math.max(BLEND, this.apart(this.now[row], line) / HAND))
    } else this.blend[row] = Math.min(2, this.blend[row] + seconds / this.lasts[row])
    this.names[row] = name
    this.now[row] = line
    const blend = this.blend[row]
    if (blend >= 1 && other) this.before[row] = this.line(other, point)
    this.weight[row] = blend < 1 ? blend : 1 - (other ? share * (blend - 1) : 0)
  }
  /** Ricomincia da capo, anche se il movimento è lo stesso: ci si arriva come a uno nuovo. */
  again(row: number): void { if (row < this.names.length && this.names[row] !== null) this.names[row] = '' }
  /** Chi entra non deve partire dalla posa di chi aveva la riga prima di lui. */
  forget(row: number): void { if (row < this.names.length) this.names[row] = null }

  private grow(rows: number): void {
    const size = Math.max(32, rows * 2), bigger = (old: Float32Array): Float32Array<ArrayBuffer> => { const next = new Float32Array(size); next.set(old); return next }
    this.before = bigger(this.before); this.now = bigger(this.now); this.weight = bigger(this.weight); this.blend = bigger(this.blend); this.lasts = bigger(this.lasts)
    while (this.names.length < size) this.names.push(null)
  }
}

/** Che cosa ha in mano, per scegliere il movimento. */
export type Load = 'nothing' | 'both-hands' | 'cart'
/** Il movimento di chi cammina o sta fermo; i gesti dipendono dall'arredo, e li sceglie chi lo conosce. */
export function movementFor(action: number, load: Load): readonly string[] {
  const walks = action === ACTION.walk || action === ACTION.run
  // dove manca `push` si cammina e si sta fermi come gli altri
  if (load === 'cart') return walks ? ['push', 'walk'] : ['push_idle', 'idle']
  if (load === 'both-hands') return walks ? ['carry', 'walk'] : ['carry_idle', 'idle']
  return walks ? action === ACTION.run ? ['run', 'walk'] : ['walk'] : ['idle']
}
export const motionOf = (name: string): Entry | null => (Object.hasOwn(MOTIONS, name) ? MOTIONS[name] : null)
