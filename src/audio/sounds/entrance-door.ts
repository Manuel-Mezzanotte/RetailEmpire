import type { Proposal } from '../door'
import { NOTE } from '../things'
import { about, finish, ring, silence, type Luck, type Paint, type Samples } from '../synth'

/** Una nota di un campanello elettronico: quando, quale, in quanto si spegne e quanto è forte. */
type Note = readonly [at: number, name: keyof typeof NOTE, last: number, loud: number]

/**
 * Il campanello di un negozietto aperto tutta la notte: un altoparlante piccolo, sopra la porta, che suona poche note quando entri. Le parti di ogni
 * nota sono multipli esatti, non come quelle di una campana di metallo: è ciò che lo fa sembrare elettronico. La seconda voce, appena più alta, lo scalda.
 */
const doorbell = (seconds: number, notes: readonly Note[]): Paint => (luck): Samples => {
  // sempre la stessa melodia: da una volta all'altra cambiano appena il passo e la forza di ogni nota
  const out = silence(seconds), pace = about(luck, 1, 0.02)
  for (const [at, name, last, loud] of notes) {
    const hz = NOTE[name]
    ring(out, at * pace, [
      { hz, last, loud: 0.6 }, { hz: hz * 1.0014, last: last * 0.95, loud: 0.28 }, { hz: hz * 2, last: last * 0.6, loud: 0.15 }, { hz: hz * 3, last: last * 0.42, loud: 0.15 },
      { hz: hz * 5, last: last * 0.2, loud: 0.04 },
    ], { loud: loud * about(luck, 1, 0.08), soft: 0.006 })
  }
  return finish(out, -23)
}

/**
 * Tre melodie nostre. Non sono quelle di nessuna catena: niente din don di due note che scende di una terza, niente rintocchi di campanile, e nemmeno le
 * altre note del gioco, così non si scambia la porta per un incasso o per l'apertura (decisione 82).
 */
export const DOORS: Readonly<Record<Proposal, (luck: Luck, take: number) => Samples>> = {
  // A · Il din don con la risposta: due note larghe che scendono, e una terza piccola che risale
  A: doorbell(1.75, [[0, 'a5', 0.8, 0.9], [0.25, 'e5', 0.95, 1], [0.56, 'g5', 0.85, 0.5]]),
  // B · Il saltello: quattro note svelte, l'ultima è la più alta
  B: doorbell(1.35, [[0, 'e5', 0.32, 0.8], [0.115, 'g5', 0.32, 0.8], [0.23, 'd5', 0.36, 0.85], [0.375, 'a5', 0.85, 1]]),
  // C · La musichetta: cinque note che dondolano e si aprono sul do alto
  C: doorbell(1.75, [[0, 'e5', 0.34, 0.9], [0.15, 'd5', 0.3, 0.75], [0.25, 'g5', 0.42, 0.95], [0.42, 'e5', 0.4, 0.75], [0.6, 'c6', 0.95, 0.9]]),
}
