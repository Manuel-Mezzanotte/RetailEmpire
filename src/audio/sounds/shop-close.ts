import { chime, NOTE } from '../things'
import { finish, silence, type Samples } from '../synth'

/** È uscito l'ultimo cliente: le stesse tre note dell'apertura, che scendono, più lente e più scure. */
export function shopClose(): Samples {
  const out = silence(2.5)
  for (const [i, hz] of [NOTE.g5, NOTE.e5, NOTE.c5].entries()) {
    chime(out, 0.002 + i * 0.23, hz, { last: 1.05 + 0.35 * i, loud: 0.72 - 0.06 * i, bright: 0.45, soft: 0.009 })
    chime(out, 0.002 + i * 0.23, hz / 2, { last: 1.1, loud: 0.24, bright: 0.2, soft: 0.014 })
  }
  return finish(out, -23)
}
