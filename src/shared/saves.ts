// Le copie in viaggio: la busta che si spedisce, e che cosa risponde il sito (docs/tecnica/salvataggi.md, 2, 4 e 6).
// La busta la scrive src/save; la leggono il sito, il sito finto e ancora src/save, quando ritrova una copia nel browser.
import type { SignUpProblems } from './account'
import type { SlotSummary } from './slots'

export type SlotNumber = 1 | 2 | 3
/** Un codice a caso fatto dal browser: di una copia, di una partita, di una finestra, di un'eliminazione. */
export type Uuid = string
type Bytes = Uint8Array<ArrayBuffer>

// ---------------------------------------------------------------- la busta

export interface SaveHeader {
  readonly save: Uuid                // questa copia: rimandandola, il codice resta lo stesso
  readonly after: Uuid | null        // la copia di cui prende il posto; null se lo slot era vuoto
  readonly base: Uuid | null         // l'ultima copia per lo slot 1 fatta o aperta da questa partita (PA-97)
  readonly kept: Uuid | null         // solo per lo slot 1: in quale copia è stata conservata la partita di prima (PA-118)
  readonly game: Uuid
  readonly window: Uuid
  readonly name: string | null       // il nome scritto dal giocatore (PA-92); null se non l'ha scritto
  readonly summary: SlotSummary
  readonly picture: number           // quanti byte pesa l'immagine, 0 se non c'è
  readonly file: number              // quanti byte pesa la partita compressa
}

/** I pesi più grandi che il sito accetta, in byte. Sono gli stessi scritti nel database. */
export const SAVE_LIMITS = { header: 16 * 1024, picture: 40 * 1024, file: 3 * 1024 * 1024 } as const

/** Che immagine è, dalle prime lettere. Il sito accetta solo queste due (salvataggi.md, 2). */
export function pictureType(picture: Bytes): 'image/webp' | 'image/jpeg' | null {
  const starts = (letters: string, at = 0): boolean => [...letters].every((letter, i) => picture[at + i] === letter.charCodeAt(0))
  if (starts('RIFF') && starts('WEBP', 8)) return 'image/webp'
  return starts('\xff\xd8\xff') ? 'image/jpeg' : null
}

const LETTERS = [0x52, 0x45, 0x53, 0x31]   // «RES1»
const START = LETTERS.length + 4           // le lettere e la lunghezza della testata

/** Scrive una busta. I due pesi della testata li mette lei. */
export function packSave(header: Omit<SaveHeader, 'picture' | 'file'>, picture: Bytes | null, file: Bytes): Bytes {
  const weights = { picture: picture?.length ?? 0, file: file.length }
  const head = new TextEncoder().encode(JSON.stringify({ ...header, ...weights }))
  const bytes = new Uint8Array(START + head.length + weights.picture + weights.file)
  bytes.set(LETTERS)
  new DataView(bytes.buffer).setUint32(LETTERS.length, head.length, true)
  bytes.set(head, START)
  if (picture) bytes.set(picture, START + head.length)
  bytes.set(file, START + head.length + weights.picture)
  return bytes
}

/** Una busta che non si legge. */
export class BadSave extends Error {
  override readonly name = 'BadSave'
}
export interface OpenedSave {
  /** Com'è scritta: chi la riceve da fuori ne controlla ogni campo. Qui si guardano solo i due pesi. */
  readonly header: unknown
  readonly picture: Bytes | null
  readonly file: Bytes
}

/** Legge una busta. Se non è intera, o ha qualcosa in più, lancia `BadSave`. Immagine e partita non sono copiate: sono pezzi di `bytes`. */
export function readSave(bytes: Bytes): OpenedSave {
  if (bytes.length < START || LETTERS.some((letter, at) => bytes[at] !== letter)) throw new BadSave('non comincia con RES1')
  const long = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(LETTERS.length, true)
  const body = START + long
  if (long > SAVE_LIMITS.header || body > bytes.length) throw new BadSave(`la testata dice di essere lunga ${long} byte`)
  const header = parse(bytes.subarray(START, body))
  const picture = weight(header, 'picture'), file = weight(header, 'file')
  if (file === 0 || body + picture + file !== bytes.length) throw new BadSave('i pesi della testata non sono quelli della busta')
  return {
    header,
    picture: picture > 0 ? bytes.subarray(body, body + picture) : null,
    file: bytes.subarray(body + picture),
  }
}
function parse(head: Bytes): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(head))
  } catch (error) {
    throw new BadSave('la testata non è JSON', { cause: error })
  }
}
function weight(header: unknown, name: 'picture' | 'file'): number {
  const value: unknown = typeof header === 'object' && header !== null ? Reflect.get(header, name) : undefined
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new BadSave(`nella testata manca il peso «${name}»`)
  return value
}

// ---------------------------------------------------------------- le richieste e le risposte

/** L'account per cui è stata aperta la pagina: l'intestazione di ogni richiesta, tranne quella dell'immagine. */
export const PLAYER_HEADER = 'x-player'
/** Il codice della copia, nella risposta che porta una partita. */
export const SAVE_HEADER = 'x-save'

/** Una copia come la mostra il sito, senza aprirla. */
export interface StoredSave {
  readonly save: Uuid
  readonly base: Uuid | null
  readonly name: string | null
  readonly summary: SlotSummary
  readonly savedAt: string           // la data del sito: «2026-12-25T14:05:00.000Z»
  readonly picture: boolean          // se c'è un'immagine da chiedere
}
/** `GET /api/saves`: gli slot 1, 2 e 3; null se è vuoto. */
export interface SlotsAnswer {
  readonly slots: readonly [StoredSave | null, StoredSave | null, StoredSave | null]
}
/** `PUT /api/saves/N`, `DELETE /api/saves/N` e la copia: fatto, o era già fatto. Dice che copia c'è adesso nello slot. */
export interface SaveAnswer {
  readonly now: Uuid | null
  readonly savedAt: string | null
}
/** `POST /api/saves/copy` */
export interface CopyRequest {
  readonly save: Uuid                // il codice della copia nuova
  readonly from: SlotNumber
  readonly to: SlotNumber
  readonly saw: { readonly from: Uuid; readonly to: Uuid | null }   // i codici visti nei due slot
  readonly window: Uuid
}
/** `DELETE /api/saves/N` */
export interface EraseRequest {
  readonly erase: Uuid               // il codice di questa eliminazione
  readonly saw: Uuid | null          // la copia vista sul sito
  readonly copies: readonly Uuid[]   // quelle viste nel browser, e i codici già mandati senza risposta: al massimo `ERASED_COPIES`
}
/** Uno slot ricorda cento codici: con quello dell'eliminazione e quello della copia vista, di altri ce ne stanno novantotto. */
export const ERASED_COPIES = 98
/** `POST /api/play`. `DELETE /api/play` porta solo `window`, e risponde {}. */
export interface PlayRequest {
  readonly window: Uuid
  readonly take?: true               // «Continua qui»
}
export interface PlayAnswer {
  readonly build: string             // la versione del gioco che c'è sul sito
}

/** Un no del sito. La risposta è `{ "error": { "code": … } }`. */
export type SiteRefusal = Readonly<
  | { code: 'NEWER_COPY'; slot: SlotNumber; now: StoredSave | null; knew: boolean }   // now: null se lo slot è vuoto
  | { code: 'PLAYING_ELSEWHERE'; savedAt: string | null }                             // l'ultimo salvataggio nello slot 1 (PA-106)
  | { code: 'SIGN_UP_REFUSED'; problems: SignUpProblems }                             // la registrazione, voce per voce (PA-06)
  | { code: PlainRefusal }
>
/** I no che non hanno altro da dire. */
export type PlainRefusal = Exclude<keyof typeof REFUSAL_STATUS, 'NEWER_COPY' | 'PLAYING_ELSEWHERE' | 'SIGN_UP_REFUSED'>
/** Con quale numero risponde. Con 429 e 503 c'è anche l'intestazione `Retry-After`, in secondi. */
export const REFUSAL_STATUS = {
  NEWER_COPY: 409, PLAYING_ELSEWHERE: 409, ACCOUNT_CHANGED: 409,
  AUTH_REQUIRED: 401,
  WRONG_CREDENTIALS: 401,            // nome, email o password sbagliati: quale non lo dice (PA-08)
  SIGN_UP_REFUSED: 422,
  FOREIGN_ORIGIN: 403,               // la richiesta non parte dalle nostre pagine
  NOT_FOUND: 404,                    // la partita o l'immagine di una copia che lì non c'è più
  INVALID_INPUT: 400, PAYLOAD_TOO_LARGE: 413,
  TOO_MANY_REQUESTS: 429, DISK_FULL: 503, BUSY: 503, UNAVAILABLE: 503,
} as const
