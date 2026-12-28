import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** L'anta di un frigo: la guarnizione che tiene, cede tutta insieme, e un soffio d'aria. */
export function coolerDoor(luck: Luck): Samples {
  const out = silence(0.46), gives = about(luck, 0.085, 0.12)
  brush(out, 0, luck, { seconds: gives + 0.01, hz: [240, 760], narrow: 1.4, loud: 0.24, rise: 0.88, fall: 1 })
  // le calamite si staccano una dopo l'altra, sempre più in fretta
  for (let i = 0; i < 5; i++) ring(out, gives * (1 - 0.62 ** (i + 1)), [{ hz: about(luck, 690, 0.12), last: 0.016, loud: 0.12 + 0.03 * i }], { soft: 0.0015 })
  ring(out, gives, [{ hz: about(luck, 124, 0.05), last: 0.1, loud: 0.6 }, { hz: about(luck, 226, 0.05), last: 0.075, loud: 0.5 }, { hz: about(luck, 455, 0.05), last: 0.04, loud: 0.22 }], { soft: 0.004 })
  brush(out, gives, luck, { seconds: 0.32, hz: [1_250, 520], narrow: 0.6, loud: 0.13, rise: 0.12, fall: 2 })
  return finish(soften(out, 3_200), -29)
}
