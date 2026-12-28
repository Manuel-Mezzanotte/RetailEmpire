import { chime, NOTE } from '../things'
import { finish, silence, type Samples } from '../synth'

/** Le note dell'accordo, dal basso, con quanto è forte ognuna. */
const CHORD = [[NOTE.c4, 0.72], [NOTE.g4, 0.6], [NOTE.c5, 0.62], [NOTE.e5, 0.6], [NOTE.g5, 0.46], [NOTE.d6, 0.17]] as const

/** Un livello nuovo: un accordo caldo, aperto dal basso verso l'alto come su un'arpa. */
export function levelUp(): Samples {
  const out = silence(2.8)
  for (const [i, [hz, loud]] of CHORD.entries()) chime(out, 0.003 + i * 0.055, hz, { last: 2.5 - 0.18 * i, loud, bright: 0.55, soft: 0.014 })
  return finish(out, -20)
}
