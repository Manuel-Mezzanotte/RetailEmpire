// Che forma deve avere ciò che arriva: ogni campo, e nessuno in più (docs/tecnica/salvataggi.md, 7 e 10). La partita il sito non la apre:
// ne guarda solo il peso e le prime lettere.
import { z } from 'zod'
import {
  BadSave, ERASED_COPIES, pictureType, readSave, SAVE_LIMITS, type CopyRequest, type EraseRequest, type OpenedSave, type PlayRequest, type SaveHeader, type SlotNumber,
} from '@/shared/saves'
import { COPY_NAME, type SlotSummary } from '@/shared/slots'
import { writable } from '../db/writable'
import { Refused } from '../http'

type Bytes = Uint8Array<ArrayBuffer>

/** Il `format` più alto che questo sito accetta: quello delle regole (`FORMAT` in src/rules), che una prova confronta con questo. */
export const FORMAT = 6
/** Quanto pesa al massimo una busta: la testata, l'immagine, la partita, e gli otto byte con cui comincia. */
export const ENVELOPE = 8 + SAVE_LIMITS.header + SAVE_LIMITS.picture + SAVE_LIMITS.file

const uuid = z.string().regex(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
const count = z.int().min(0)
/** Un testo da mostrare su uno slot. *Perché non se ne rifiuta uno che non si può scrivere:* per una lettera strana nel nome del negozio quella partita non si salverebbe più. */
const text = (most: number) => z.string().min(1).max(most).transform(writable)

const slot = z.union([z.literal(1), z.literal(2), z.literal(3)])
const summary = z.strictObject({
  shop: text(SAVE_LIMITS.header), symbol: count, main: count, second: count, now: count, balance: z.int(), level: count, format: count, build: text(SAVE_LIMITS.header),
}) satisfies z.ZodType<SlotSummary, unknown>
const header = z.strictObject({
  save: uuid, after: uuid.nullable(), base: uuid.nullable(), kept: uuid.nullable(), game: uuid, window: uuid,
  name: text(COPY_NAME).nullable(),                                // PA-92
  summary, picture: count, file: count,
}) satisfies z.ZodType<SaveHeader, unknown>
export const COPY = z.strictObject({
  save: uuid, from: slot, to: slot, saw: z.strictObject({ from: uuid, to: uuid.nullable() }), window: uuid,
}) satisfies z.ZodType<CopyRequest>
export const PLAY = z.strictObject({ window: uuid, take: z.literal(true).optional() }) satisfies z.ZodType<PlayRequest>
export const LEAVE = z.strictObject({ window: uuid }) satisfies z.ZodType<Pick<PlayRequest, 'window'>>
export const ERASE = z.strictObject({ erase: uuid, saw: uuid.nullable(), copies: z.array(uuid).max(ERASED_COPIES) }) satisfies z.ZodType<EraseRequest>

/** Il numero di uno slot, com'è scritto nell'indirizzo. */
export function slotNumber(written: string): SlotNumber {
  if (written !== '1' && written !== '2' && written !== '3') throw new Refused({ code: 'NOT_FOUND' })
  return Number(written) as SlotNumber
}

export interface Envelope extends Omit<OpenedSave, 'header'> { readonly header: SaveHeader }
/** Apre una busta e ne controlla tutto ciò che si può senza aprire la partita. */
export function openEnvelope(bytes: Bytes): Envelope {
  const opened = opening(bytes), { picture, file } = opened
  if ((picture?.length ?? 0) > SAVE_LIMITS.picture || file.length > SAVE_LIMITS.file) throw new Refused({ code: 'PAYLOAD_TOO_LARGE' })
  const read = header.safeParse(opened.header)
  // una partita è un file gzip
  if (!read.success || file[0] !== 0x1f || file[1] !== 0x8b || (picture && !pictureType(picture)) || read.data.summary.format > FORMAT) throw new Refused({ code: 'INVALID_INPUT' })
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
