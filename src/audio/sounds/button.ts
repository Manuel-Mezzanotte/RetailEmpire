import { about, brush, finish, ring, silence, type Luck, type Samples } from '../synth'

/** Un pulsante che cambia il negozio: un tocco leggero, di legno. */
export function button(luck: Luck): Samples {
  const out = silence(0.1), size = about(luck, 1, 0.03)
  ring(out, 0.001, [{ hz: 640 * size, last: 0.05, loud: 0.7 }, { hz: 1_130 * size, last: 0.038, loud: 0.5 }, { hz: 1_890 * size, last: 0.022, loud: 0.22 }], { soft: 0.0016 })
  brush(out, 0, luck, { seconds: 0.012, hz: [2_400, 1_500], loud: 0.1 })
  return finish(out, -29)
}
