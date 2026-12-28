// Le misure di un suono: ciò che si può sapere senza ascoltarlo. Le usano le prove e chi disegna le immagini.
import { RATE, type Samples } from '../../src/audio/synth'

/** Quanto c'è di ogni frequenza, da 0 a metà dei campioni, in `size / 2` gradini. Con i bordi sfumati (finestra di Hann), se non si dice di no. */
export function spectrum(samples: Samples, from: number, size: number, faded = true): Float64Array {
  const re = new Float64Array(size), im = new Float64Array(size), bits = Math.log2(size)
  for (let i = 0; i < size; i++) {
    let mirrored = 0
    for (let b = 0; b < bits; b++) if (i & (1 << b)) mirrored |= 1 << (bits - 1 - b)
    re[mirrored] = (samples[from + i] ?? 0) * (faded ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size) : 1)
  }
  for (let half = 1; half < size; half *= 2) for (let start = 0; start < size; start += 2 * half) for (let k = 0; k < half; k++) {
    const angle = -Math.PI * k / half, cos = Math.cos(angle), sin = Math.sin(angle), a = start + k, b = a + half
    const x = re[b] * cos - im[b] * sin, y = re[b] * sin + im[b] * cos
    re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y
  }
  return Float64Array.from({ length: size / 2 }, (_, i) => re[i] ** 2 + im[i] ** 2)
}

const SIZE = 2_048
export interface Measures {
  readonly seconds: number
  readonly peak: number
  /** Il primo e l'ultimo campione. */
  readonly ends: readonly [number, number]
  /** Il fondo fermo: la media di tutti i campioni. */
  readonly rest: number
  /** Che parte dell'energia sta sopra i 6 kHz, da 0 a 1: tanta vuol dire aspro. */
  readonly sharp: number
  /** Il baricentro del suono, in hertz: basso è scuro, alto è chiaro. */
  readonly middle: number
  /** La nota più forte, in hertz. */
  readonly strongest: number
  /** In quanti secondi, dopo il punto più forte, scende di 40 decibel. */
  readonly fades: number
}
export function measure(samples: Samples): Measures {
  const total = new Float64Array(SIZE / 2)
  for (let from = 0; from < samples.length; from += SIZE / 2) spectrum(samples, from, SIZE).forEach((power, i) => { total[i] += power })
  const hz = (i: number): number => i * RATE / SIZE
  let sum = 0, above = 0, weighted = 0, best = 0
  total.forEach((power, i) => {
    sum += power
    weighted += power * hz(i)
    if (hz(i) > 6_000) above += power
    if (power > total[best]) best = i
  })
  // l'altezza del suono ogni 5 millesimi
  const step = RATE / 200, heights = Array.from({ length: Math.ceil(samples.length / step) }, (_, k) => samples.subarray(k * step, (k + 1) * step).reduce((most, x) => Math.max(most, Math.abs(x)), 0))
  const peak = Math.max(...heights), top = heights.indexOf(peak), lastLoud = heights.findLastIndex((height) => height > peak / 100)
  return {
    seconds: samples.length / RATE, peak, ends: [samples[0], samples[samples.length - 1]], rest: samples.reduce((all, x) => all + x, 0) / samples.length,
    sharp: above / sum, middle: weighted / sum, strongest: hz(best), fades: (lastLoud - top) / 200,
  }
}

const STEP = 256
/** I colpi, o le note, di un suono: quando comincia ognuno e la sua frequenza più forte. Si guarda che cosa c'è di nuovo rispetto a un attimo prima. */
export function hits(samples: Samples): readonly { readonly at: number; readonly hz: number }[] {
  const frames = Math.ceil(samples.length / STEP) + 4, before = new Float32Array(samples.length + 2 * SIZE), rises: number[] = []
  before.set(samples, SIZE)
  let last = new Float64Array(SIZE / 4)
  for (let frame = 0; frame < frames; frame++) {
    const now = spectrum(before, SIZE + (frame - 3) * STEP, SIZE / 2).map(Math.sqrt)
    rises.push(now.reduce((sum, x, i) => sum + Math.max(0, x - last[i]), 0))
    last = now
  }
  const most = Math.max(...rises), found: { at: number; hz: number }[] = []
  for (const [frame, rise] of rises.entries()) {
    if (rise < most * 0.22 || rise < Math.max(...rises.slice(Math.max(0, frame - 5), frame + 6))) continue
    const at = Math.max(0, frame * STEP - SIZE / 4), after = spectrum(before, SIZE + at, SIZE), was = spectrum(before, at - SIZE / 4, SIZE)
    let best = 0
    after.forEach((power, i) => { if (power - was[i] > after[best] - was[best]) best = i })
    found.push({ at: at / RATE, hz: best * RATE / SIZE })
  }
  return found
}

/** Quanto pesa per l'orecchio una frequenza (curva A, IEC 61672), come potenza. */
function weight(hz: number): number {
  const f2 = hz ** 2, curve = 12_194 ** 2 * f2 ** 2 / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12_194 ** 2))
  return (curve * 1.2589) ** 2
}
/** Quanto è forte per l'orecchio, in decibel: il decimo di secondo più forte. Rifatto da capo con lo spettro, per controllare i conti di chi lo prepara. */
export function heard(samples: Samples, rate = RATE): number {
  const size = 8_192, window = Math.round(rate / 10), part = new Float32Array(size)
  let most = 0
  for (let from = 0; from === 0 || from < samples.length - window; from += Math.round(window / 5)) {
    part.fill(0)
    part.set(samples.subarray(from, from + window))
    most = Math.max(most, spectrum(part, 0, size, false).reduce((sum, power, i) => sum + power * weight(i * rate / size), 0))
  }
  return 10 * Math.log10(2 * most / size / window)
}
