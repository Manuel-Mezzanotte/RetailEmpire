import { chime, NOTE } from '../things'
import { about, finish, ring, silence, type Luck, type Samples } from '../synth'

/** Il negozio apre: gli interruttori che scattano, una fila di luci dopo l'altra, e tre note che salgono. */
export function shopOpen(luck: Luck): Samples {
  const out = silence(2.2)
  for (const [at, loud] of [[0.001, 0.5], [0.1, 0.4], [0.165, 0.34]] as const) {
    ring(out, at, [{ hz: about(luck, 1_550, 0.05), last: 0.016, loud: 0.5 }, { hz: about(luck, 330, 0.05), last: 0.03, loud: 0.5 }, { hz: about(luck, 2_750, 0.05), last: 0.01, loud: 0.2 }], { loud, soft: 0.0008 })
  }
  for (const [i, hz] of [NOTE.c5, NOTE.e5, NOTE.g5].entries()) {
    chime(out, 0.3 + i * 0.17, hz, { last: 1 + 0.35 * i, loud: 0.62 + 0.1 * i, soft: 0.006 })
    chime(out, 0.3 + i * 0.17, hz / 2, { last: 0.9, loud: 0.2, bright: 0.3, soft: 0.01 })
  }
  return finish(out, -21)
}
