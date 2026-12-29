import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Un pezzo preso dal ripiano o posato: un tocco piccolo, a turno di vetro, di cartone e di plastica. */
export function shelf(luck: Luck, take: number): Samples {
  const out = silence(0.18), size = about(luck, 1, 0.08), of = (['glass', 'card', 'plastic'] as const)[take % 3]
  if (of === 'glass') {
    ring(out, 0.001, [{ hz: 1_720 * size, last: 0.13, loud: 0.5 }, { hz: 2_980 * size, last: 0.075, loud: 0.22 }, { hz: 4_450 * size, last: 0.04, loud: 0.08 }, { hz: 420 * size, last: 0.03, loud: 0.3 }], { soft: 0.0016 })
  } else if (of === 'card') {
    brush(out, 0, luck, { seconds: 0.07, hz: [1_300, 600], narrow: 0.6, loud: 0.5, rise: 0.12, fall: 2.4 })
    ring(out, 0.004, [{ hz: 265 * size, last: 0.04, loud: 0.35 }, { hz: 520 * size, last: 0.025, loud: 0.2 }], { soft: 0.0025 })
  } else {
    ring(out, 0.001, [{ hz: 590 * size, last: 0.042, loud: 0.6 }, { hz: 1_010 * size, last: 0.03, loud: 0.42 }, { hz: 1_880 * size, last: 0.016, loud: 0.16 }], { soft: 0.0018 })
    brush(out, 0.002, luck, { seconds: 0.03, hz: [2_000, 1_200], loud: 0.08 })
  }
  return finish(soften(out, 6_000), -32)
}
