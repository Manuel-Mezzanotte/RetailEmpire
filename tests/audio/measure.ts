// Le misure di un suono: ciò che si può sapere senza ascoltarlo. Le usano le prove e chi disegna le immagini.
import { RATE, type Samples } from '../../src/audio/synth'

/** Quanto c'è di ogni frequenza, da 0 a metà dei campioni, in `size / 2` gradini. Finestra di Hann. */
export function spectrum(samples: Samples, from: number, size: number): Float64Array {
  const re = new Float64Array(size), im = new Float64Array(size), bits = Math.log2(size)
  for (let i = 0; i < size; i++) {
    let mirrored = 0
    for (let b = 0; b < bits; b++) if (i & (1 << b)) mirrored |= 1 << (bits - 1 - b)
    re[mirrored] = (samples[from + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size))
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
