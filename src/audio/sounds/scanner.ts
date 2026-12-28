import { about, finish, ring, silence, type Luck, type Samples } from '../synth'

const NOTE = 784, SECONDS = 0.085

/** Il lettore di codici della cassa: un bip corto e basso. Un solo tono con poche note sopra, che cresce e si spegne in pochi millesimi: niente spigoli. */
export function scanner(luck: Luck): Samples {
  const out = silence(SECONDS + 0.05), hz = about(luck, NOTE, 0.004)
  for (let i = 0; i < out.length; i++) {
    const t = i / 48_000, turn = 2 * Math.PI * hz * t
    const shape = Math.min(1, t / 0.006) * (t < SECONDS ? 1 : Math.max(0, 1 - (t - SECONDS) / 0.045)) ** 2
    out[i] = shape * (Math.sin(turn) + 0.16 * Math.sin(2 * turn) + 0.07 * Math.sin(3 * turn))
  }
  // il ticchettio della plastica del lettore, appena
  ring(out, 0, [{ hz: 2_350, last: 0.02, loud: 0.12 }])
  return finish(out, -25)
}
