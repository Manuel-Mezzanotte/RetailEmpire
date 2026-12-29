import { NOTE } from '../things'
import { about, finish, ring, silence, type Luck, type Samples } from '../synth'

/** Un arredo è montato: uno scatto netto, come un pezzo che entra nel suo incastro. Subito dopo, piano, il metallo che risuona. */
export function ready(luck: Luck): Samples {
  const out = silence(0.42), size = about(luck, 1, 0.02)
  ring(out, 0.001, [{ hz: 1_650 * size, last: 0.02, loud: 0.4 }, { hz: 2_700 * size, last: 0.014, loud: 0.22 }], { soft: 0.0006 })
  ring(out, 0.022, [
    { hz: 196 * size, last: 0.09, loud: 0.36 }, { hz: 392 * size, last: 0.075, loud: 0.5 }, { hz: 905 * size, last: 0.05, loud: 0.46 }, { hz: 1_840 * size, last: 0.03, loud: 0.3 },
    { hz: 3_050 * size, last: 0.018, loud: 0.13 }, { hz: NOTE.d6, last: 0.32, loud: 0.12 }, { hz: NOTE.d6 * 1.0025, last: 0.3, loud: 0.07 },
  ], { soft: 0.0011 })
  return finish(out, -24)
}
