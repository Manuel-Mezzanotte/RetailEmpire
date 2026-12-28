import { chime, NOTE } from '../things'
import { finish, silence, type Samples } from '../synth'

/** «Urgente»: le due note di «Attenzione» un'ottava più su, con la prima ripetuta. Chiare e svelte, ma non è una sirena. */
export function urgent(): Samples {
  const out = silence(1.05)
  chime(out, 0.002, NOTE.a5, { last: 0.3, loud: 0.72 })
  chime(out, 0.135, NOTE.a5, { last: 0.32, loud: 0.78 })
  chime(out, 0.27, NOTE.d6, { last: 0.75, loud: 0.85 })
  chime(out, 0.27, NOTE.d5, { last: 0.55, loud: 0.26, bright: 0.4, soft: 0.006 })
  return finish(out, -21)
}
