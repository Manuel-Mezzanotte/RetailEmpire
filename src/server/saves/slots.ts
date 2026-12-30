// Gli slot nel database (docs/tecnica/salvataggi.md, 10): qui si leggono e si scrivono. Quando si può scrivere lo decide ./saves.ts.
import { Prisma } from '@/generated/prisma/client'
import type { SaveHeader, SlotNumber, StoredSave, Uuid } from '@/shared/saves'
import type { SlotSummary } from '@/shared/slots'

type Bytes = Uint8Array<ArrayBuffer>
/** Una modifica: o si fa tutta, o niente. */
export type Change = Prisma.TransactionClient

/** Quanti codici e quante partite ricorda uno slot. */
const CODES = 100, GAMES = 20

export interface Slot {
  /** La copia che c'è, come si mostra; null se lo slot è vuoto. */
  readonly shown: StoredSave | null
  /** I codici accettati o eliminati, dal più nuovo; quello di adesso è fra loro. */
  readonly past: readonly Uuid[]
  /** Le partite passate di qui, dalla più nuova. */
  readonly games: readonly Uuid[]
  /** Quanti byte pesano la partita e la sua immagine. */
  readonly file: number
  readonly picture: number
}
export type Slots = Readonly<Record<SlotNumber, Slot>>
const EMPTY: Slot = { shown: null, past: [], games: [], file: 0, picture: 0 }

interface SlotRow {
  readonly number: SlotNumber
  readonly save: Uuid | null
  readonly past: Uuid[]
  readonly games: Uuid[]
  readonly base: Uuid | null
  readonly name: string | null
  readonly summary: SlotSummary | null
  readonly savedAt: Date | null
  readonly file: number
  readonly picture: number
}

/** I tre slot di un account. Partite e immagini non si leggono: di quelle si chiede solo il peso, che il database sa già. */
export async function readSlots(change: Pick<Change, '$queryRaw'>, player: string): Promise<Slots> {
  const rows = await change.$queryRaw<SlotRow[]>`
    SELECT number, save, past, games, base, name, summary, "savedAt",
      coalesce(octet_length(file), 0) AS file, coalesce(octet_length(picture), 0) AS picture
    FROM "Slot" WHERE "userId" = ${player}`
  const slot = (number: SlotNumber): Slot => {
    const row = rows.find((one) => one.number === number)
    if (!row) return EMPTY
    const { save, past, games, base, name, summary, savedAt, file, picture } = row, full = save !== null && summary !== null && savedAt !== null
    return { past, games, file, picture, shown: full ? { save, base, name, summary, savedAt: savedAt.toISOString(), picture: picture > 0 } : null }
  }
  return { 1: slot(1), 2: slot(2), 3: slot(3) }
}

/** Il lucchetto dell'account: chi arriva insieme aspetta qui. Falso se l'account non c'è più. */
export async function lock(change: Change, player: string): Promise<boolean> {
  const rows = await change.$queryRaw<unknown[]>`SELECT 1 FROM "user" WHERE id = ${player} FOR UPDATE`
  return rows.length > 0
}

/** Ciò che uno slot si ricorda dopo una copia nuova. */
const memory = ({ past, games }: Slot, save: Uuid, game: Uuid) => ({
  past: [save, ...past].slice(0, CODES), games: [game, ...games.filter((known) => known !== game)].slice(0, GAMES),
})
interface Where { readonly player: string; readonly number: SlotNumber; readonly slot: Slot; readonly savedAt: Date }

export async function writeSlot(change: Change, { player, number, slot, savedAt }: Where, { save, base, name, summary, game }: SaveHeader, picture: Bytes | null, file: Bytes): Promise<void> {
  const copy = { ...memory(slot, save, game), save, base, name, format: summary.format, summary: { ...summary }, picture, file, savedAt }
  await change.slot.upsert({
    where: { userId_number: { userId: player, number } },
    create: { userId: player, number, revision: 1, ...copy }, update: { ...copy, revision: { increment: 1 } },
    select: { number: true },
  })
}

/** Copia uno slot in un altro. La partita non esce dal database. */
export async function copySlot(change: Change, { player, number, slot, savedAt }: Where, from: SlotNumber, { save, base, game }: { readonly save: Uuid; readonly base: Uuid; readonly game: Uuid }): Promise<void> {
  const { past, games } = memory(slot, save, game)
  await change.$executeRaw`
    INSERT INTO "Slot" ("userId", number, save, past, games, base, revision, name, format, summary, picture, file, "savedAt")
    SELECT "userId", ${number}, ${save}::uuid, ${past}::uuid[], ${games}::uuid[], ${base}::uuid, 1, name, format, summary, picture, file, ${savedAt}
    FROM "Slot" WHERE "userId" = ${player} AND number = ${from}
    ON CONFLICT ("userId", number) DO UPDATE SET
      save = EXCLUDED.save, past = EXCLUDED.past, games = EXCLUDED.games, base = EXCLUDED.base, revision = "Slot".revision + 1,
      name = EXCLUDED.name, format = EXCLUDED.format, summary = EXCLUDED.summary, picture = EXCLUDED.picture, file = EXCLUDED.file, "savedAt" = EXCLUDED."savedAt"`
}

/** Svuota uno slot. La riga resta, e ricorda i codici che non devono tornare: anche di uno slot in cui il sito non aveva niente (PA-98). */
export async function emptySlot(change: Change, player: string, number: SlotNumber, { past }: Slot, codes: readonly Uuid[]): Promise<void> {
  const nothing = { past: [...new Set([...codes, ...past])].slice(0, CODES), save: null, base: null, name: null, format: null, summary: Prisma.DbNull, picture: null, file: null, savedAt: null }
  await change.slot.upsert({
    where: { userId_number: { userId: player, number } },
    create: { userId: player, number, revision: 1, ...nothing }, update: { ...nothing, revision: { increment: 1 } },
    select: { number: true },
  })
}

/** Mette da parte la partita che c'è, prima che ne arrivi una con un formato più nuovo: di ogni slot se ne tiene una (salvataggi.md, 3). */
export async function setAside(change: Change, { player, number, savedAt }: Where): Promise<void> {
  await change.$executeRaw`
    INSERT INTO "KeptSave" ("userId", number, base, name, format, summary, file, "keptAt")
    SELECT "userId", number, base, name, format, summary, file, ${savedAt} FROM "Slot" WHERE "userId" = ${player} AND number = ${number}
    ON CONFLICT ("userId", number) DO UPDATE SET
      base = EXCLUDED.base, name = EXCLUDED.name, format = EXCLUDED.format, summary = EXCLUDED.summary, file = EXCLUDED.file, "keptAt" = EXCLUDED."keptAt"`
}
