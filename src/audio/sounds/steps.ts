import { about, brush, finish, ring, silence, soften, type Luck, type Samples } from '../synth'

/**
 * Un passo leggero, con la suola morbida: due sfioramenti, il tallone e la punta, e sotto appena un po' di corpo. Nessun tonfo: è quello che rende un
 * passo pesante. Un piede per volta. Dev'essere il suono più piano di tutti, perché è quello che torna più spesso (decisione 82).
 */
export function steps(luck: Luck): Samples {
  const out = silence(0.19), toe = about(luck, 0.07, 0.15)
  brush(out, 0, luck, { seconds: about(luck, 0.07, 0.1), hz: [about(luck, 880, 0.12), 560], narrow: 0.7, loud: 0.3, rise: 0.4, fall: 2.5 })
  brush(out, toe, luck, { seconds: about(luck, 0.09, 0.15), hz: [about(luck, 1_150, 0.15), 720], narrow: 0.7, loud: 0.2, rise: 0.45, fall: 2 })
  ring(out, 0.004, [{ hz: about(luck, 340, 0.1), last: 0.04, loud: 0.05 }], { soft: 0.014 })
  return finish(soften(out, 2_400), -44)
}
