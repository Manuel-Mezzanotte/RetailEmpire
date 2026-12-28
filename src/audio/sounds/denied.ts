import { about, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Non si può: due colpetti sordi, come nocche su una porta imbottita. Il secondo è un poco più basso. */
export function denied(luck: Luck): Samples {
  const out = silence(0.27)
  for (const [at, down] of [[0.002, 1], [0.105, 0.86]] as const) {
    ring(out, at, [{ hz: about(luck, 236, 0.02) * down, last: 0.09, loud: 0.8 }, { hz: about(luck, 389, 0.02) * down, last: 0.065, loud: 0.6 }, { hz: about(luck, 640, 0.02) * down, last: 0.038, loud: 0.26 }], { loud: down, soft: 0.005 })
  }
  return finish(soften(out, 1_800), -27)
}
