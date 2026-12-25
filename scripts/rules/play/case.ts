// Il caso da rifare quando le regole si fermano (docs/TECNICA.md, 8): l'ultima copia, o l'inizio, e le mosse fatte da lì in poi.
import { MINUTE } from '../../../src/catalog'
import { createGame, unpack, type SavedGame } from '../../../src/rules'
import type { Time } from '../../../src/shared/basics'
import type { FromRules, NewGame } from '../../../src/shared/envelopes'
import { realGame, type Played } from './game'
import { Session } from './session'
import { when } from './tell'

/** Il file che la pagina fa scaricare con «Scarica il caso». */
export interface GameCase {
  readonly saved: string | null                                                         // il testo dell'ultima copia fatta o aperta…
  readonly start: NewGame | null                                                        // …o l'inizio, se una copia non c'è ancora
  readonly moves: Extract<FromRules, { kind: 'stopped' }>['moves']
  readonly now: Time                                                                    // l'ora dell'ultimo messaggio arrivato
  readonly message: string                                                              // com'è finita
}

export function readCase(text: string): GameCase {
  const found = JSON.parse(text) as Partial<GameCase>
  if ((!found.saved && !found.start) || !Array.isArray(found.moves) || typeof found.now !== 'number') throw new Error('nel file non c’è un caso da rifare: servono saved o start, moves e now')
  return found as GameCase
}
const gameOf = ({ saved, start }: GameCase): Played => realGame(saved ? unpack(JSON.parse(saved) as SavedGame) : createGame(start!))

/** Rifà le mosse ai loro istanti, poi va avanti fino a dove si era fermato. Se l'errore c'è ancora esce da qui con quello. */
export function replayCase(found: GameCase, write: (text: string) => void, open = gameOf): void {
  const session = new Session(open(found), write)
  write(`Si era fermato così: ${found.message}`)
  for (const { at, command } of found.moves) {
    session.pass(at)
    write(`> ${JSON.stringify(command)}`)
    session.send(command)
  }
  // un messaggio alla vista può mancare di qualche passo: un minuto in più basta
  session.pass(Math.max(session.now, found.now) + MINUTE)
  write(`Nessun errore fino a ${when(session.now)}: qui il caso non si ripete.`)
}
