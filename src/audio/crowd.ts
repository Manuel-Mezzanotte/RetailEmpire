// Il brusio, con Web Audio: due cicli che girano insieme. Quanto si sente ognuno lo dice `murmur.ts`.
import { CROWDS, type CrowdName } from '../shared/sounds'
import { LOOP } from './files'
import { report } from './report'

/** In quanti secondi cambia quanto si sente, e in quanti si spegne quando il negozio tace. */
const CHANGES = 0.4, QUIET = 0.05
/** Quanto dura la prova della barra «Gente», e in quanto si accende e si spegne. */
const TRIAL = 2, FADES = 0.3

interface Loop { readonly source: AudioBufferSourceNode; readonly gain: GainNode }
export interface Crowd {
  /** Quanto si devono sentire adesso i due cicli, da 0 a 1. */
  readonly set: (levels: Readonly<Record<CrowdName, number>>) => void
  /** Il negozio tace: il brusio si spegne subito, e quando torna riparte da zero. */
  readonly quiet: () => void
  /** La prova di «Gente»: due secondi del ciclo più pieno, forti `loud`, verso `to`. */
  readonly sample: (loud: number, to: AudioNode) => void
}

/** `to`: dove va il brusio, già con il suo volume. */
export function createCrowd(context: AudioContext, to: AudioNode, load: (name: CrowdName) => Promise<AudioBuffer>): Crowd {
  let loading: Promise<void> | null = null, buffers: readonly AudioBuffer[] | null = null, loops: readonly Loop[] | null = null, trial: AudioBufferSourceNode | null = null

  /** I due file si scaricano solo la prima volta che servono. *Perché:* pronti da suonare occupano 37 MB, e in un negozio piccolo non servono mai. */
  const fetchBoth = (): Promise<void> => (loading ??= Promise.all(CROWDS.map(load)).then((both) => { buffers = both }).catch(report))
  const source = (buffer: AudioBuffer): AudioBufferSourceNode => new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: LOOP.from, loopEnd: LOOP.to })
  /** Ogni volta da un altro punto, ma lo stesso per tutti e due, e nello stesso istante: così restano insieme per sempre. */
  function start(both: readonly AudioBuffer[]): readonly Loop[] {
    const when = context.currentTime + 0.02, from = LOOP.from + Math.random() * (LOOP.to - LOOP.from)
    return both.map((buffer) => {
      const loop = { source: source(buffer), gain: new GainNode(context, { gain: 0 }) }
      loop.source.connect(loop.gain).connect(to)
      loop.source.start(when, from)
      return loop
    })
  }
  function stop(within: number): void {
    if (!loops) return
    const now = context.currentTime
    for (const { source, gain } of loops) {
      gain.gain.setTargetAtTime(0, now, within)
      source.stop(now + within * 6)
    }
    loops = null
  }

  return {
    set(levels) {
      if (!CROWDS.some((name) => levels[name] > 0)) { stop(CHANGES); return }
      if (!buffers) { fetchBoth().catch(report); return }
      loops ??= start(buffers)
      loops.forEach(({ gain }, i) => gain.gain.setTargetAtTime(levels[CROWDS[i]], context.currentTime, CHANGES))
    },
    quiet: () => stop(QUIET),
    sample(loud, to) {
      fetchBoth().then(() => {
        if (!buffers) return
        const gain = new GainNode(context, { gain: 0 }), now = context.currentTime
        trial?.stop()
        trial = source(buffers[1])
        trial.connect(gain).connect(to)
        gain.gain.setTargetAtTime(loud, now, FADES / 3)
        gain.gain.setTargetAtTime(0, now + TRIAL - FADES, FADES / 4)
        trial.start(now, LOOP.from)
        trial.stop(now + TRIAL)
      }).catch(report)
    },
  }
}
