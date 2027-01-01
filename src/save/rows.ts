// Le copie che aspettano in questo browser, una riga per copia (docs/tecnica/salvataggi.md, 5). Qui si dice solo che cosa diventano le
// righe: dove stanno lo sa ./shelf.ts, e quando cambiano lo decide ./process.ts. Una scrittura può essere rifatta da capo, anche dopo
// che era riuscita: ognuna di queste funzioni, ripetuta, non cambia più niente.
import type { SaveHeader, SlotNumber, Uuid } from '../shared/saves'

export type Bytes = Uint8Array<ArrayBuffer>

/** Una copia che il sito non ha ancora confermato. */
export interface Row extends Pick<SaveHeader, 'save' | 'after' | 'base' | 'kept' | 'game' | 'window' | 'name' | 'summary'> {
  /** Di chi è: in un browser possono entrare in due. */
  readonly player: string
  readonly slot: SlotNumber
  /** «Salva qui» in uno slot manuale: parte anche mentre si gioca. */
  readonly byHand: boolean
  /** Se è mai partita. */
  readonly tried: boolean
  /** I codici di quelle di cui ha preso il posto, partite e rimaste senza risposta: una può essere arrivata. */
  readonly sent: readonly Uuid[]
  /** Quando è nata, in millisecondi; sempre dopo quelle che c'erano già, anche se l'orologio torna indietro. */
  readonly at: number
  readonly picture: boolean
}
/** Quello che pesa, a parte: per guardare che cosa aspetta non si leggono tre megabyte. */
export interface CopyFile {
  readonly save: Uuid
  readonly picture: Bytes | null
  readonly file: Bytes
}

/** La più nuova. */
export const newest = (rows: readonly Row[]): Row | undefined => rows.reduce<Row | undefined>((last, row) => (last && last.at > row.at ? last : row), undefined)

/** Una copia, o quella che intanto ne ha preso il posto. */
export const waitingFor = (rows: readonly Row[], save: Uuid): Row | undefined =>
  rows.find((row) => row.save === save) ?? rows.find(({ sent }) => sent.includes(save))

/**
 * Aggiunge una copia nuova. Se prende il posto di una che aspetta ne eredita `after`, `kept` e i codici già mandati. *Perché:* il sito
 * quella di prima può non averla vista, e la nuova deve dire quale copia sostituisce davvero (salvataggi.md, 5).
 */
export function added(rows: readonly Row[], fresh: Omit<Row, 'at' | 'tried' | 'sent'>, instead: Row | undefined, now: number): readonly Row[] {
  if (rows.some(({ save }) => save === fresh.save)) return rows
  const at = Math.max(now, ...rows.map((row) => row.at + 1)), row: Row = { ...fresh, at, tried: false, sent: [] }
  if (!instead) return [...rows, row]
  const { after, kept, sent, tried, save } = instead
  return [...rows.filter((other) => other !== instead), { ...row, after, kept, sent: tried ? [...sent, save] : sent }]
}

/**
 * Il sito ha una copia: non aspetta più, e quella che ne aveva preso il posto adesso viene dopo di lei. `kept` ha finito il suo lavoro: nello
 * slot c'è già questa partita, e quella di prima non si può più coprire.
 */
export const confirmed = (rows: readonly Row[], save: Uuid): readonly Row[] =>
  removed(rows, save).map((row) => (row.sent.includes(save) ? { ...row, after: save, kept: null, sent: row.sent.filter((code) => code !== save) } : row))

export const removed = (rows: readonly Row[], save: Uuid): readonly Row[] => rows.filter((row) => row.save !== save)

/** Cambia una riga sola, se c'è ancora. */
export const changed = (rows: readonly Row[], save: Uuid, change: Partial<Row>): readonly Row[] => rows.map((row) => (row.save === save ? { ...row, ...change } : row))

/** L'ultima volta che un account è entrato in questo browser, in millisecondi. */
export interface Visit {
  readonly player: string
  readonly at: number
}
/** Dopo quanto, se un account non rientra, le sue copie si tolgono: 90 giorni (PA-121). */
const FORGOTTEN = 90 * 24 * 60 * 60 * 1_000

/**
 * È appena entrato `player`: che cosa si segna, e di chi si toglie tutto. Mai di chi è appena entrato, né di chi ha ancora una scheda aperta.
 * Di un account che ha copie ma che nessuno ha mai segnato, i giorni si contano da adesso.
 */
export function entered(player: string, now: number, visits: readonly Visit[], rows: readonly Row[], open: ReadonlySet<Uuid>): { readonly visits: readonly Visit[]; readonly gone: readonly string[] } {
  const known = new Set(visits.map((visit) => visit.player)), here = new Set(rows.flatMap((row) => (open.has(row.window) ? row.player : [])))
  const fresh = [...new Set(rows.map((row) => row.player))].filter((other) => other !== player && !known.has(other)).map((other) => ({ player: other, at: now }))
  return {
    visits: [{ player, at: now }, ...fresh],
    gone: visits.filter((visit) => visit.player !== player && now - visit.at >= FORGOTTEN && !here.has(visit.player)).map((visit) => visit.player),
  }
}
