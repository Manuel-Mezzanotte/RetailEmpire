import { NOTE } from '../things'
import { about, finish, ring, silence, type Luck, type Samples } from '../synth'

/** Le due note: quando, quale, in quanto si spegne e quanto è forte. */
const NOTES = [[0, NOTE.a5, 0.8, 0.9], [0.25, NOTE.e5, 0.95, 1]] as const

/**
 * La porta: il campanello elettronico di un negozietto aperto tutta la notte, un din don di due note larghe che scendono. Le parti di ogni nota sono
 * multipli esatti, non come quelle di una campana di metallo: è ciò che lo fa sembrare elettronico. La seconda voce, appena più alta, lo scalda.
 * L'ha scelto Manuel fra tre proposte, togliendo una terza nota che risaliva (decisione 82).
 */
export function entranceDoor(luck: Luck): Samples {
  // sempre le stesse note: da una volta all'altra cambiano appena il passo e la forza
  const out = silence(1.5), pace = about(luck, 1, 0.02)
  for (const [at, hz, last, loud] of NOTES) {
    ring(out, at * pace, [
      { hz, last, loud: 0.6 }, { hz: hz * 1.0014, last: last * 0.95, loud: 0.28 }, { hz: hz * 2, last: last * 0.6, loud: 0.15 }, { hz: hz * 3, last: last * 0.42, loud: 0.15 },
      { hz: hz * 5, last: last * 0.2, loud: 0.04 },
    ], { loud: loud * about(luck, 1, 0.08), soft: 0.006 })
  }
  return finish(out, -23)
}
