// Un altro computer dello stesso giocatore. Passa dal sito come farebbe davvero, e la finestra che si sta provando se ne accorge da sola.
import type { SaveHeader, SlotNumber, Uuid } from '../../shared/saves'
import type { SlotSummary } from '../../shared/slots'
import type { Site } from './site'

type Bytes = Uint8Array<ArrayBuffer>
/** La partita dell'esempio di PA-97: «Via Roma, giorno 34, sabato 15:00, 30.120 €». */
export const VIA_ROMA: SlotSummary = { shop: 'Via Roma', symbol: 3, main: 24, second: 26, now: 48_420_000, balance: 3_012_000, level: 4, format: 1, build: 'stand-in' }
/** Il file compresso più piccolo che il sito accetta: dentro c'è solo «{}». */
const EMPTY_GAME = Uint8Array.of(31, 139, 8, 0, 0, 0, 0, 0, 0, 3, 171, 174, 5, 0, 67, 191, 166, 163, 2, 0, 0, 0)

/** Ciò che si può scegliere di una copia fatta di là. Il resto è quello di `VIA_ROMA`, senza nome e senza immagine. */
export interface OtherCopy extends Partial<Pick<SaveHeader, 'game' | 'base' | 'name' | 'summary'>> {
  readonly picture?: Bytes
  readonly file?: Bytes
}
export interface OtherComputer {
  /** Apre la partita di là, anche se qui si sta giocando: «Continua qui» (PA-106). */
  plays(): void
  /** Chiude la partita. */
  stops(): void
  /** Salva in uno slot, senza chiedere, e restituisce il codice della copia. Serve anche a cominciare con uno slot già pieno. */
  saves(slot: SlotNumber, copy?: OtherCopy): Uuid
  erases(slot: SlotNumber): void
}

export function createOtherComputer(site: Site): OtherComputer {
  const window = crypto.randomUUID(), itsGame = crypto.randomUUID()
  const there = (slot: SlotNumber): Uuid | null => site.copyIn(slot)?.shown.save ?? null
  /** Di là la domanda non la legge nessuno: se il sito dice di no, chi sta provando lo deve sapere. */
  function sure(answer: object): void {
    if ('code' in answer) throw new Error(`all'altro computer il sito ha detto di no: ${String(answer.code)}`)
  }
  return {
    plays: () => sure(site.play({ window, take: true })),
    stops: () => site.leave(window),
    saves(slot, { game = itsGame, base = null, name = null, summary = VIA_ROMA, picture = null, file = EMPTY_GAME }: Omit<OtherCopy, 'picture'> & { picture?: Bytes | null } = {}) {
      const save = crypto.randomUUID(), playing = site.memory.playing?.window === window
      if (slot === 1) sure(site.play({ window, take: true }))
      sure(site.put(slot, { save, after: there(slot), base, kept: null, game, window, name, summary, picture: picture?.length ?? 0, file: file.length }, picture, file))
      if (slot === 1 && !playing) site.leave(window)
      return save
    },
    erases: (slot) => sure(site.erase(slot, { erase: crypto.randomUUID(), saw: there(slot), copies: [] })),
  }
}
