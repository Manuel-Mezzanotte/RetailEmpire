import { chime, coin, drawer, NOTE } from '../things'
import { about, finish, silence, type Luck, type Samples } from '../synth'

/**
 * Un cliente ha pagato, il suono più bello del gioco: il cassetto è solo un tocco di legno, e la moneta canta due note che salgono, sol e do.
 * L'ha scelto Manuel fra tre proposte (decisione 82).
 */
export function sale(luck: Luck): Samples {
  const out = silence(1.35), stop = drawer(out, 0, luck, { slides: 0.07, loud: 0.5, rattle: 3 }), first = stop + 0.05, second = first + about(luck, 0.105, 0.04)
  chime(out, first, NOTE.g5, { last: 0.55, loud: 0.42 })
  coin(out, first, luck, { hz: NOTE.g6 * 2, last: 0.22, loud: 0.09 })
  chime(out, second, NOTE.c6, { last: 1.05, loud: 0.62 })
  chime(out, second, NOTE.c5, { last: 0.7, loud: 0.18, bright: 0.3 })
  coin(out, second, luck, { hz: NOTE.c6 * 3, last: 0.42, loud: 0.16 })
  return finish(out, -19)
}
