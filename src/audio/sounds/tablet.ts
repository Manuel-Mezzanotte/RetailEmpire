import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Il tablet che si apre o si chiude: un oggetto piatto appoggiato sul banco. Prima un bordo, poi tutto il resto. */
export function tablet(luck: Luck): Samples {
  const out = silence(0.24), flat = about(luck, 0.036, 0.15)
  brush(out, 0, luck, { seconds: 0.05, hz: [500, 900], loud: 0.06, rise: 0.7 })
  for (const [at, loud] of [[0.012, 0.45], [0.012 + flat, 1]] as const) {
    ring(out, at, [
      { hz: about(luck, 176, 0.03), last: 0.11, loud: 0.5 }, { hz: about(luck, 318, 0.03), last: 0.085, loud: 0.62 }, { hz: about(luck, 705, 0.03), last: 0.05, loud: 0.42 },
      { hz: about(luck, 1_420, 0.03), last: 0.025, loud: 0.14 },
    ], { loud, soft: 0.0022 })
  }
  return finish(soften(out, 4_500), -27)
}
