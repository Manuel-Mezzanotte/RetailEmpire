import { about, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Un giro di chiave: quattro o cinque scatti del cricchetto, che rallentano, sul metallo dell'arredo. */
export function build(luck: Luck): Samples {
  const out = silence(0.27), clicks = luck() < 0.5 ? 4 : 5
  for (let i = 0, at = 0.001; i < clicks; i++, at += about(luck, 0.031 + 0.004 * i, 0.1)) {
    ring(out, at, [
      { hz: about(luck, 1_480, 0.03), last: 0.026, loud: 0.5 }, { hz: about(luck, 2_390, 0.03), last: 0.018, loud: 0.3 }, { hz: about(luck, 505, 0.04), last: 0.035, loud: 0.5 },
    ], { loud: 0.6 + 0.4 * i / (clicks - 1), soft: 0.0009 })
  }
  return finish(soften(out, 5_000), -28)
}
