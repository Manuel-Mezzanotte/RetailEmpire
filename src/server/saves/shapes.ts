// Che forma deve avere ciò che arriva: ogni campo, e nessuno in più (docs/tecnica/salvataggi.md, 7 e 10). La partita il sito non la apre:
// ne guarda solo il peso e le prime lettere.
import { z } from 'zod'
import { BadSave, readSave, SAVE_LIMITS, type CopyRequest, type OpenedSave, type SaveHeader, type SlotNumber } from '@/shared/saves'
import type { SlotSummary } from '@/shared/slots'
import { Refused } from '../http'

type Bytes = Uint8Array<ArrayBuffer>

/** Il `format` più alto che questo sito accetta: quello delle regole (`FORMAT` in src/rules), che una prova confronta con questo. */
export const FORMAT = 1
/** Quanto pesa al massimo una busta: la testata, l'immagine, la partita, e gli otto byte con cui comincia. */
export const ENVELOPE = 8 + SAVE_LIMITS.header + SAVE_LIMITS.picture + SAVE_LIMITS.file

const uuid = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
const count = z.int().min(0)
/**
 * Un testo da mostrare su uno slot. Il database non sa scrivere il carattere zero né mezzo carattere: si cambiano qui. *Perché non si
 * rifiutano:* per una lettera strana nel nome del negozio quella partita non si salverebbe più.
 */
const text = (most: number) => z.string().min(1).max(most).transform((written) => written.toWellFormed().replaceAll('\0', '\ufffd'))

const slot = z.union([z.literal(1), z.literal(2), z.literal(3)])
const summary = z.strictObject({
  shop: text(SAVE_LIMITS.header), symbol: count, main: count, second: count, now: count, balance: z.int(), level: count, format: count, build: text(SAVE_LIMITS.header),
}) satisfies z.ZodType<SlotSummary, unknown>
const header = z.strictObject({
  save: uuid, after: uuid.nullable(), base: uuid.nullable(), kept: uuid.nullable(), game: uuid, window: uuid,
  name: text(30).nullable(),                                       // PA-92
  summary, picture: count, file: count,
}) satisfies z.ZodType<SaveHeader, unknown>
export const COPY = z.strictObject({
  save: uuid, from: slot, to: slot, saw: z.strictObject({ from: uuid, to: uuid.nullable() }), window: uuid,
}) satisfies z.ZodType<CopyRequest>

/** Il numero di uno slot, com'è scritto nell'indirizzo. */
export function slotNumber(written: string): SlotNumber {
  if (written !== '1' && written !== '2' && written !== '3') throw new Refused({ code: 'NOT_FOUND' })
  return Number(written) as SlotNumber
}

const starts = (bytes: Bytes, letters: string, at = 0): boolean => [...letters].every((letter, i) => bytes[at + i] === letter.charCodeAt(0))
/** Che immagine è, dalle prime lettere: le altre non si accettano. */
export function pictureType(picture: Bytes): 'image/webp' | 'image/jpeg' | null {
  if (starts(picture, 'RIFF') && starts(picture, 'WEBP', 8)) return 'image/webp'
  return starts(picture, '\xff\xd8\xff') ? 'image/jpeg' : null
}

export interface Envelope extends Omit<OpenedSave, 'header'> { readonly header: SaveHeader }
/** Apre una busta e ne controlla tutto ciò che si può senza aprire la partita. */
export function openEnvelope(bytes: Bytes): Envelope {
  const opened = opening(bytes), { picture, file } = opened
  if ((picture?.length ?? 0) > SAVE_LIMITS.picture || file.length > SAVE_LIMITS.file) throw new Refused({ code: 'PAYLOAD_TOO_LARGE' })
  const read = header.safeParse(opened.header)
  // una partita è un file gzip
  if (!read.success || !starts(file, '\x1f\x8b') || (picture && !pictureType(picture)) || read.data.summary.format > FORMAT) throw new Refused({ code: 'INVALID_INPUT' })
  return { header: read.data, picture, file }
}
function opening(bytes: Bytes): OpenedSave {
  try {
    return readSave(bytes)
  } catch (cause) {
    if (cause instanceof BadSave) throw Object.assign(new Refused({ code: 'INVALID_INPUT' }), { cause })
    throw cause
  }
}
