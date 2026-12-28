import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Un passo su una piastrella con la suola morbida: il tallone che si appoggia, poi la pianta che struscia. Un piede per volta. */
export function steps(luck: Luck): Samples {
  const out = silence(0.21), toe = about(luck, 0.075, 0.15)
  // il tallone: un tonfo sordo, quasi senza nota
  ring(out, 0.002, [
    { hz: about(luck, 148, 0.1), last: 0.06, loud: 0.42 }, { hz: about(luck, 262, 0.1), last: 0.045, loud: 0.4 }, { hz: about(luck, 510, 0.12), last: 0.028, loud: 0.24 },
  ], { soft: 0.004 })
  brush(out, 0, luck, { seconds: 0.05, hz: [1_050, 480], loud: 0.4, rise: 0.12, fall: 3 })
  // la pianta: gomma sul pavimento lucido
  brush(out, toe, luck, { seconds: about(luck, 0.095, 0.15), hz: [about(luck, 1_250, 0.15), 700], narrow: 0.7, loud: 0.26, rise: 0.3, fall: 2 })
  ring(out, toe, [{ hz: about(luck, 165, 0.1), last: 0.05, loud: 0.2 }], { soft: 0.005 })
  return finish(soften(out, 3_600), -36)
}
