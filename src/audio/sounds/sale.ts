import { chime, coin, drawer, NOTE } from '../things'
import { about, finish, ring, silence, type Luck, type Paint, type Samples } from '../synth'

const LOUD = -19

/** A · Il cassetto e la moneta: legno, rotelle, un tonfo; poi una moneta sola che cade sulle altre, rimbalza due volte e resta a suonare. */
function drawerAndCoin(luck: Luck): Samples {
  const out = silence(1.15), stop = drawer(out, 0, luck, { loud: 0.8 }), falls = stop + 0.13, hz = about(luck, 3_050, 0.02)
  coin(out, falls, luck, { hz, last: 0.62, loud: 0.5 })
  coin(out, falls + 0.085, luck, { hz: hz * 1.004, last: 0.4, loud: 0.2 })
  coin(out, falls + 0.135, luck, { hz: hz * 0.997, last: 0.3, loud: 0.1 })
  return finish(out, LOUD)
}

/** B · La cassa di una volta: la campanella che scatta con il cassetto, e le monete sotto. */
function oldRegister(luck: Luck): Samples {
  const out = silence(1.5), hz = about(luck, NOTE.e6, 0.001)
  ring(out, 0.018, [
    { hz, last: 1.15, loud: 0.6 }, { hz: hz * 1.0027, last: 1.05, loud: 0.42 }, { hz: hz * 2.004, last: 0.7, loud: 0.3 }, { hz: hz * 2.99, last: 0.42, loud: 0.17 },
    { hz: hz * 4.16, last: 0.2, loud: 0.07 },
  ], { loud: 0.46, soft: 0.0012 })
  const stop = drawer(out, 0, luck, { slides: 0.17, loud: 0.72, rattle: 7 })
  coin(out, stop + 0.09, luck, { hz: about(luck, 3_350, 0.02), last: 0.36, loud: 0.17 })
  return finish(out, LOUD)
}

/** C · Le due note: il cassetto è solo un tocco di legno, e la moneta canta due note che salgono, sol e do. */
function twoNotes(luck: Luck): Samples {
  const out = silence(1.35), stop = drawer(out, 0, luck, { slides: 0.07, loud: 0.5, rattle: 3 }), first = stop + 0.05, second = first + about(luck, 0.105, 0.04)
  chime(out, first, NOTE.g5, { last: 0.55, loud: 0.42 })
  coin(out, first, luck, { hz: NOTE.g6 * 2, last: 0.22, loud: 0.09 })
  chime(out, second, NOTE.c6, { last: 1.05, loud: 0.62 })
  chime(out, second, NOTE.c5, { last: 0.7, loud: 0.18, bright: 0.3 })
  coin(out, second, luck, { hz: NOTE.c6 * 3, last: 0.42, loud: 0.16 })
  return finish(out, LOUD)
}

/** Le tre proposte per il suono più bello del gioco: sceglie Manuel, ascoltandole in `/dev/sounds`. Poi ne resta una sola. */
export const SALES: Readonly<Record<'A' | 'B' | 'C', Paint>> = { A: drawerAndCoin, B: oldRegister, C: twoNotes }
