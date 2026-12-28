// Gli attrezzi con cui ogni suono si calcola (docs/TECNICA.md, 6): conti puri su una fila di campioni, senza browser. Un suono è fatto di due cose:
// ciò che risuona, come un legno, un vetro o una moneta (`ring`), e ciò che struscia o soffia (`brush`). Alla fine passa sempre da `finish`.

/** Campioni al secondo di ogni suono. Il browser li porta da sé alla frequenza delle casse. */
export const RATE = 48_000
/** Una fila di campioni, da −1 a 1: un suono solo, al centro. Da che parte si sente lo decide chi lo riproduce. */
export type Samples = Float32Array<ArrayBuffer>
/** La sorte di una variante: da 0 a 1, 1 escluso. Con lo stesso seme viene sempre lo stesso suono. */
export type Luck = () => number
/** Come si prepara un suono: ogni variante è un colpo un poco diverso, non lo stesso suonato due volte (AS-114). */
export type Paint = (luck: Luck) => Samples

export function lucky(seed: number): Luck {
  let state = Math.imul(seed + 1, 0x9e3779b1) | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}
/** Un numero vicino a `value`: al massimo `by` volte più grande o più piccolo. `about(luck, 100, 0.05)` va da 95 a 105. */
export const about = (luck: Luck, value: number, by: number): number => value * (1 + by * (2 * luck() - 1))

export const silence = (seconds: number): Samples => new Float32Array(Math.ceil(seconds * RATE))
const place = (seconds: number): number => Math.round(seconds * RATE)

/** Un modo di vibrare: la sua nota, in quanti secondi si spegne (di 60 decibel), quanto è forte. */
export interface Mode { readonly hz: number; readonly last: number; readonly loud: number }

/**
 * Un colpo su una cosa che risuona: ogni modo parte insieme agli altri e si spegne da solo. `soft` sono i secondi in cui il colpo arriva in fondo:
 * un feltro ci mette più di una chiave, e toglie le note alte.
 */
export function ring(out: Samples, at: number, modes: readonly Mode[], { loud = 1, soft = 0.001 }: { readonly loud?: number; readonly soft?: number } = {}): void {
  const from = place(at), rise = Math.max(1, place(soft))
  for (const mode of modes) {
    // oltre un quarto dei campioni una nota diventa un'altra: meglio niente
    if (mode.hz > RATE / 4) continue
    const damp = Math.exp(-6.908 / (mode.last * RATE)), turn = 2 * Math.PI * mode.hz / RATE, end = Math.min(out.length, from + place(mode.last * 1.3))
    const near = 2 * damp * Math.cos(turn), far = damp * damp
    let before = 0, now = damp * Math.sin(turn)
    for (let i = from; i < end; i++) {
      const step = i - from, hit = step < rise ? 0.5 - 0.5 * Math.cos(Math.PI * step / rise) : 1
      out[i] += before * hit * mode.loud * loud
      const next = near * now - far * before
      before = now
      now = next
    }
  }
}

interface Brush {
  readonly seconds: number
  /** La parte di rumore che si sente: la frequenza in mezzo, all'inizio e alla fine. */
  readonly hz: readonly [number, number]
  /** Quanto è stretta: 0,5 è un soffio largo, 5 quasi una nota. */
  readonly narrow?: number
  readonly loud: number
  /** Che parte del tempo passa a crescere, da 0 a 1. Il resto si spegne. */
  readonly rise?: number
  /** Come si spegne: 1 piano piano, 4 subito. */
  readonly fall?: number
}

/** Un soffio di rumore che cresce e si spegne: una suola, un cartone che struscia, un cassetto che scorre. */
export function brush(out: Samples, at: number, luck: Luck, { seconds, hz: [start, stop], narrow = 0.8, loud, rise = 0.15, fall = 2 }: Brush): void {
  const from = place(at), length = place(seconds), end = Math.min(out.length, from + length), glide = Math.log(stop / start), sieve = new Sieve(narrow)
  for (let i = from; i < end; i++) {
    const t = (i - from) / length
    sieve.at(start * Math.exp(glide * t))
    sieve.pass(2 * luck() - 1)
    out[i] += sieve.band / narrow * loud * (t < rise ? 0.5 - 0.5 * Math.cos(Math.PI * t / rise) : ((1 - t) / (1 - rise)) ** fall)
  }
}

/** Un filtro solo, che divide un suono in basso, mezzo e alto, e la cui frequenza si può spostare mentre lavora. */
export class Sieve {
  low = 0
  band = 0
  high = 0
  private tune = 0
  private gate = 0
  private first = 0
  private second = 0

  constructor(private readonly narrow = Math.SQRT1_2) {}
  at(hz: number): this {
    this.tune = Math.tan(Math.PI * Math.min(0.45, hz / RATE))
    this.gate = 1 / (1 + this.tune * (this.tune + 1 / this.narrow))
    return this
  }
  pass(sample: number): void {
    const rest = sample - this.second, band = this.gate * (this.first + this.tune * rest), low = this.second + this.tune * band
    this.first = 2 * band - this.first
    this.second = 2 * low - this.second
    this.low = low
    this.band = band
    this.high = sample - band / this.narrow - low
  }
}
/** Toglie ciò che sta sopra una frequenza: rende morbido. */
export function soften(out: Samples, hz: number): Samples {
  const sieve = new Sieve().at(hz)
  for (let i = 0; i < out.length; i++) { sieve.pass(out[i]); out[i] = sieve.low }
  return out
}

/** Quanto è forte un suono per l'orecchio, in decibel: il decimo di secondo più forte, contando meno i bassi e gli acutissimi (curva A). */
export function loudness(samples: Samples): number {
  const window = place(0.1), power = new Float32Array(samples.length), lows = [20.6, 20.6, 107.7, 737.9].map((hz) => 1 / (1 + 2 * Math.PI * hz / RATE)), top = 1 - Math.exp(-2 * Math.PI * 12_194 / RATE)
  const was = [0, 0, 0, 0], is = [0, 0, 0, 0], round = [0, 0]
  let sum = 0, most = 0
  for (let i = 0; i < samples.length; i++) {
    let x = samples[i]
    for (let k = 0; k < 4; k++) { is[k] = lows[k] * (is[k] + x - was[k]); was[k] = x; x = is[k] }
    for (let k = 0; k < 2; k++) x = round[k] += top * (x - round[k])
    power[i] = (x * 1.259) ** 2
    sum += power[i] - (i >= window ? power[i - window] : 0)
    if (sum > most) most = sum
  }
  return 10 * Math.log10(most / window + 1e-12)
}

const FLOOR = 35, FADE_IN = 0.0004, FADE_OUT = 0.012
/** Il punto più alto che un suono può toccare. */
export const PEAK = 0.9

/** L'ultimo passo di ogni suono: comincia e finisce a zero, se no farebbe «tac»; non ha un fondo fermo; ed è forte `loud` decibel (0 è il massimo). */
export function finish(out: Samples, loud: number): Samples {
  const sieve = new Sieve().at(FLOOR), rise = place(FADE_IN), drop = place(FADE_OUT)
  for (let i = 0; i < out.length; i++) {
    sieve.pass(out[i])
    const left = out.length - 1 - i
    out[i] = sieve.high * (i < rise ? i / rise : 1) * (left < drop ? 0.5 - 0.5 * Math.cos(Math.PI * left / drop) : 1)
  }
  let peak = 0
  for (const sample of out) peak = Math.max(peak, Math.abs(sample))
  const scale = Math.min(10 ** ((loud - loudness(out)) / 20), PEAK / peak)
  for (let i = 0; i < out.length; i++) out[i] *= scale
  return out
}
