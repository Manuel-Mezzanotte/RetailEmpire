import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Un arredo messo al suo posto: pesante e pieno, tocca terra e si assesta. */
export function place(luck: Luck): Samples {
  const out = silence(0.48), settles = about(luck, 0.085, 0.15)
  for (const [at, loud] of [[0.002, 1], [settles, 0.34]] as const) {
    ring(out, at, [
      { hz: about(luck, 92, 0.04), last: 0.2, loud: 0.34 }, { hz: about(luck, 158, 0.04), last: 0.17, loud: 0.5 }, { hz: about(luck, 262, 0.04), last: 0.13, loud: 0.62 },
      { hz: about(luck, 447, 0.05), last: 0.09, loud: 0.5 }, { hz: about(luck, 820, 0.05), last: 0.05, loud: 0.28 }, { hz: about(luck, 1_430, 0.05), last: 0.025, loud: 0.1 },
    ], { loud, soft: 0.0035 })
  }
  brush(out, 0, luck, { seconds: 0.09, hz: [700, 260], loud: 0.24, rise: 0.08, fall: 2.5 })
  return finish(soften(out, 3_800), -24)
}
