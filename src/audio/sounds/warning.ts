import { chime, NOTE } from '../things'
import { finish, silence, type Samples } from '../synth'

/** «Attenzione»: due note tranquille, la e re, su un legno morbido. */
export function warning(): Samples {
  const out = silence(1)
  chime(out, 0.002, NOTE.a4, { last: 0.5, loud: 0.7, bright: 0.5, soft: 0.008 })
  chime(out, 0.19, NOTE.d5, { last: 0.8, loud: 0.8, bright: 0.5, soft: 0.008 })
  return finish(out, -23)
}
