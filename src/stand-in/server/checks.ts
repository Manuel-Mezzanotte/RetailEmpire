// Il sito vero controlla ogni campo che riceve, e ne rifiuta uno in più (docs/tecnica/salvataggi.md, 10). Questo fa lo stesso, a mano:
// altrimenti una richiesta sbagliata passerebbe qui e verrebbe rifiutata solo da quello vero.
import { ERASED_COPIES, type CopyRequest, type EraseRequest, type PlayRequest, type SaveHeader } from '../../shared/saves'
import type { SlotSummary } from '../../shared/slots'

type Check = (value: unknown) => boolean

const uuid: Check = (value) => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)
const integer: Check = (value) => Number.isSafeInteger(value)
const count: Check = (value) => Number.isSafeInteger(value) && Number(value) >= 0
const text: Check = (value) => typeof value === 'string' && value !== ''
const slot: Check = (value) => value === 1 || value === 2 || value === 3
const orNull = (check: Check): Check => (value) => value === null || check(value)

/** Tutti questi campi, ognuno giusto, e nessun altro. */
const shape = <T>(fields: Readonly<Record<keyof T, Check>>) => (value: unknown): value is T =>
  typeof value === 'object' && value !== null && Object.keys(value).every((name) => Object.hasOwn(fields, name)) &&
  Object.entries<Check>(fields).every(([name, check]) => check(Reflect.get(value, name)))

export const isHeader = shape<SaveHeader>({
  save: uuid, after: orNull(uuid), base: orNull(uuid), kept: orNull(uuid), game: uuid, window: uuid,
  name: orNull((value) => text(value) && String(value).length <= 30),   // PA-92
  summary: shape<SlotSummary>({
    shop: text, symbol: count, main: count, second: count, now: count, balance: integer, level: count, format: count, build: text,
  }),
  picture: count, file: count,
})
export const isCopy = shape<CopyRequest>({ save: uuid, from: slot, to: slot, saw: shape<CopyRequest['saw']>({ from: uuid, to: orNull(uuid) }), window: uuid })
export const isErase = shape<EraseRequest>({ erase: uuid, saw: orNull(uuid), copies: (value) => Array.isArray(value) && value.length <= ERASED_COPIES && value.every(uuid) })
export const isPlay = shape<PlayRequest>({ window: uuid, take: (value) => value === undefined || value === true })
export const isLeave = shape<Pick<PlayRequest, 'window'>>({ window: uuid })

const starts = (bytes: Uint8Array, letters: string, at = 0): boolean => [...letters].every((letter, i) => bytes[at + i] === letter.charCodeAt(0))
/** Una partita compressa con gzip: il sito guarda le prime lettere e non la apre. */
export const isGame = (file: Uint8Array): boolean => starts(file, '\x1f\x8b')
/** Che immagine è, dalle prime lettere: solo WebP e JPEG. */
export function pictureType(picture: Uint8Array): 'image/webp' | 'image/jpeg' | null {
  if (starts(picture, 'RIFF') && starts(picture, 'WEBP', 8)) return 'image/webp'
  return starts(picture, '\xff\xd8\xff') ? 'image/jpeg' : null
}
