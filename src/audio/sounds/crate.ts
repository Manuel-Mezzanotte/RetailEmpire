import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/** Un collo che si solleva o si appoggia: cartone. Le mani che strusciano, il fondo che tocca, le pieghe che scricchiolano. */
export function crate(luck: Luck): Samples {
  const out = silence(0.3), lands = about(luck, 0.05, 0.2)
  brush(out, 0, luck, { seconds: 0.11, hz: [620, 1_050], narrow: 0.6, loud: 0.2, rise: 0.6, fall: 1.6 })
  ring(out, lands, [{ hz: about(luck, 128, 0.08), last: 0.075, loud: 0.34 }, { hz: about(luck, 214, 0.08), last: 0.065, loud: 0.5 }, { hz: about(luck, 372, 0.08), last: 0.04, loud: 0.26 }], { soft: 0.004 })
  brush(out, lands, luck, { seconds: 0.14, hz: [820, 380], narrow: 0.6, loud: 0.34, rise: 0.06, fall: 2.4 })
  for (let i = 0; i < 6; i++) ring(out, lands + 0.01 + 0.12 * luck(), [{ hz: about(luck, 1_350, 0.4), last: 0.009, loud: 0.13 * luck() }], { soft: 0.0006 })
  return finish(soften(out, 3_200), -28)
}
