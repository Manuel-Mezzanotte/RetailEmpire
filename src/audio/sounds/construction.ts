import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Un pezzo di muro messo o tolto: due colpi corti sul mattone. Se ne mettono dieci di fila, quindi durano poco e non rimbombano. */
export function construction(luck: Luck): Samples {
  const out = silence(0.24), second = about(luck, 0.098, 0.1)
  for (const [at, loud] of [[0.001, 0.8], [second, 1]] as const) {
    ring(out, at, [
      { hz: about(luck, 205, 0.05), last: 0.07, loud: 0.36 }, { hz: about(luck, 430, 0.05), last: 0.055, loud: 0.55 }, { hz: about(luck, 910, 0.06), last: 0.036, loud: 0.42 },
      { hz: about(luck, 1_720, 0.06), last: 0.018, loud: 0.16 },
    ], { loud, soft: 0.0014 })
    // la polvere del mattone
    brush(out, at, luck, { seconds: 0.055, hz: [1_700, 800], loud: 0.16 * loud, rise: 0.08, fall: 2.5 })
  }
  return finish(soften(out, 5_000), -26)
}
