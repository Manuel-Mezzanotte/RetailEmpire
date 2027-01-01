// Il caso da rifare quando le regole si fermano (docs/TECNICA.md, 8). È un file: lo scrive la pagina con «Scarica il caso», e lo legge
// `npm run play -- --case <file>`.
import type { Time } from './basics'
import type { FromRules, NewGame } from './envelopes'

export interface GameCase {
  readonly saved: string | null                                               // il testo dell'ultima copia fatta o aperta…
  readonly start: NewGame | null                                              // …o l'inizio, se una copia non c'è ancora
  readonly moves: Extract<FromRules, { readonly kind: 'stopped' }>['moves']   // le mosse fatte da lì in poi
  readonly now: Time                                                          // l'ora dell'ultimo messaggio arrivato
  readonly message: string                                                    // com'è finita
}
