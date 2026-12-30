// Le partite di chi è dentro: ciò che il sito fa con gli slot (docs/tecnica/salvataggi.md, 4). Una partita non la apre mai: tiene file
// chiusi, controlla di chi sono, e quale copia sostituiscono.
import { pictureType, type PlayAnswer, SAVE_HEADER, type SaveAnswer, type SlotNumber, type SlotsAnswer, type Uuid } from '@/shared/saves'
import type { Accounts } from '../account/accounts'
import type { Database } from '../db/create'
import { json, readBody, readJson, Refused } from '../http'
import { createBudget, createHeavy } from './limits'
import { COPY, ENVELOPE, ERASE, LEAVE, openEnvelope, PLAY, slotNumber } from './shapes'
import { type Change, copySlot, emptySlot, lock, readSlots, setAside, type Slot, type Slots, writeSlot } from './slots'

type Bytes = Uint8Array<ArrayBuffer>
/** Quanti millisecondi una finestra zitta conta ancora come aperta (PA-105). */
const SILENT = 120_000
/** Quanti byte può pesare una richiesta senza partita: la più lunga è un'eliminazione, con cento codici. */
const BODY = 4_096

export type Saves = ReturnType<typeof createSaves>

interface Parts {
  readonly database: Database
  readonly accounts: Accounts
  /** L'orologio, in millisecondi. */
  readonly now?: () => number
  /** La versione del gioco che il sito sta servendo. */
  readonly build?: string
  /** Sul disco c'è poco spazio (salvataggi.md, 10): non si salva e non si copia più. Chi lo guarda davvero arriva nella fase 5. */
  readonly diskFull?: () => boolean
}
interface Work { readonly change: Change; readonly slots: Slots; readonly player: string }

export function createSaves({ database, accounts, now = Date.now, build = 'dev', diskFull = () => false }: Parts) {
  const heavy = createHeavy(), budget = createBudget(now)

  /** Cambia ciò che è di un account: una richiesta alla volta, e o tutto o niente. */
  const alone = (player: string, run: (change: Change) => Promise<SaveAnswer | PlayAnswer>): Promise<Response> => database.$transaction(async (change) => {
    // eliminato mentre la richiesta aspettava: il suo accesso se n'è andato con lui
    if (!(await lock(change, player))) throw new Refused({ code: 'AUTH_REQUIRED' })
    return run(change)
  }, { maxWait: 10_000, timeout: 20_000 }).then(json)
  const changing = (player: string, run: (work: Work) => Promise<SaveAnswer>): Promise<Response> =>
    alone(player, async (change) => run({ change, player, slots: await readSlots(change, player) }))

  /** Se sta giocando un'altra finestra, e si è fatta sentire da poco (PA-105). */
  async function elsewhere(change: Change, player: string, window: Uuid): Promise<boolean> {
    const playing = await change.play.findUnique({ where: { userId: player } })
    return playing !== null && playing.window !== window && now() - playing.seenAt.getTime() <= SILENT
  }
  const playingElsewhere = (slots: Slots): Refused => new Refused({ code: 'PLAYING_ELSEWHERE', savedAt: slots[1].shown?.savedAt ?? null })

  /** I primi passi di chi salva e di chi copia: la copia è già arrivata, oppure si può scrivere? */
  async function known({ change, player, slots }: Work, number: SlotNumber, save: Uuid, window: Uuid): Promise<SaveAnswer | null> {
    if (slots[number].past.includes(save)) return done(slots[number])
    // solo adesso: chi ha perso la conferma di una copia già arrivata la deve ricevere anche a disco pieno
    if (diskFull()) throw new Refused({ code: 'DISK_FULL' }, 60)
    if (number === 1 && await elsewhere(change, player, window)) throw playingElsewhere(slots)
    return null
  }
  /** Scrive in uno slot, dopo aver messo da parte ciò che lì ha un formato più vecchio. */
  async function writing({ change, player, slots }: Work, number: SlotNumber, format: number, bytes: number, save: Uuid, write: (where: Parameters<typeof setAside>[1]) => Promise<void>): Promise<SaveAnswer> {
    const slot = slots[number], older = slot.shown !== null && slot.shown.summary.format < format, savedAt = new Date(now()), where = { player, number, slot, savedAt }
    budget.spend(player, bytes + (older ? slot.file : 0))
    if (older) await setAside(change, where)
    await write(where)
    return { now: save, savedAt: savedAt.toISOString() }
  }

  return {
    /** `GET /api/saves` */
    list: (request: Request): Promise<Response> => accounts.withPlayer(request, async ({ id }) => {
      const { 1: first, 2: second, 3: third } = await readSlots(database, id)
      return json({ slots: [first.shown, second.shown, third.shown] } satisfies SlotsAnswer)
    }),

    /** `GET /api/saves/N`: la partita com'è, chiusa. Ad aprirla ci pensa il gioco. */
    game: (request: Request, written: string): Promise<Response> => accounts.withPlayer(request, ({ id }) => heavy(id, async () => {
      const copy = await database.slot.findUnique({ where: { userId_number: { userId: id, number: slotNumber(written) } }, select: { save: true, file: true } })
      if (!copy?.save || !copy.file) throw new Refused({ code: 'NOT_FOUND' })
      return new Response(copy.file, { headers: { 'content-type': 'application/octet-stream', [SAVE_HEADER]: copy.save } })
    })),

    /** `GET /api/saves/N/picture?save=…`: l'immagine di quella copia, se è ancora lì. */
    picture: (request: Request, written: string): Promise<Response> => accounts.withPlayer(request, async ({ id }) => {
      const copy = await database.slot.findUnique({ where: { userId_number: { userId: id, number: slotNumber(written) } }, select: { save: true, picture: true } })
      const type = copy?.picture && pictureType(copy.picture)
      if (!copy?.picture || !type || copy.save !== new URL(request.url).searchParams.get('save')) throw new Refused({ code: 'NOT_FOUND' })
      return new Response(copy.picture, { headers: { 'content-type': type } })
    }, { nameless: true }),

    /** `PUT /api/saves/N`: una copia, nella sua busta. I passi sono quelli di salvataggi.md, 4. */
    put: (request: Request, written: string): Promise<Response> => accounts.withPlayer(request, ({ id }) => heavy(id, async () => {
      const number = slotNumber(written), { header, picture, file } = openEnvelope(await readBody(request, ENVELOPE)), { save, after, kept, game, window, summary } = header
      return changing(id, async (work) => {
        const { slots, change } = work, slot = slots[number], already = await known(work, number, save, window)
        if (already) return already
        if ((slot.shown?.save ?? null) !== after) throw newer(number, slot, after, game)
        // il sito è tornato alla copia della notte, e quella conservata non c'è più: l'unica rimasta è questa
        if (number === 1 && slot.shown && kept !== null && !knows(slots, kept)) throw newer(number, slot, after, game)
        return writing(work, number, summary.format, file.length + weight(picture), save, (where) => writeSlot(change, where, header, picture, file))
      })
    })),

    /** `POST /api/saves/copy`: da uno slot a un altro, tutto qui. Il file non torna nel browser (PA-118). */
    copy: (request: Request): Promise<Response> => accounts.withPlayer(request, ({ id }) => heavy(id, async () => {
      const { save, from, to, saw, window } = await readJson(request, COPY, BODY)
      return changing(id, async (work) => {
        const { slots, change } = work, source = slots[from], target = slots[to], already = await known(work, to, save, window)
        if (already) return already
        if (source.shown?.save !== saw.from) throw newer(from, source, saw.from)
        if ((target.shown?.save ?? null) !== saw.to) throw newer(to, target, saw.to)
        return writing(work, to, source.shown.summary.format, source.file + source.picture, save, (where) => copySlot(change, where, from, { save, base: saw.from, game: source.games[0] }))
      })
    })),

    /**
     * `DELETE /api/saves/N` (PA-98): si elimina ciò che il giocatore ha visto. Se intanto lì c'è un'altra copia la conferma si rifà; se uno
     * slot l'ha già svuotato un altro computer va bene lo stesso. I codici mostrati si ricordano: una copia ancora in viaggio non torna.
     */
    erase: (request: Request, written: string): Promise<Response> => accounts.withPlayer(request, async ({ id }) => {
      const number = slotNumber(written), { erase, saw, copies } = await readJson(request, ERASE, BODY)
      return changing(id, async ({ change, slots: { [number]: slot } }) => {
        const there = slot.shown?.save ?? null
        if (slot.past.includes(erase)) return done(slot)
        if (there !== saw && !(there === null && saw !== null && slot.past.includes(saw))) throw newer(number, slot, saw)
        await emptySlot(change, id, number, slot, [erase, ...(saw === null ? [] : [saw]), ...copies])
        return { now: null, savedAt: null }
      })
    }),

    /** `POST /api/play` (PA-105, PA-106): «qui si gioca». Lo dice chi apre una partita, e poi ogni 30 secondi. `take`: «Continua qui». */
    play: (request: Request): Promise<Response> => accounts.withPlayer(request, async ({ id }) => {
      const { window, take } = await readJson(request, PLAY, BODY)
      return alone(id, async (change) => {
        if (!take && await elsewhere(change, id, window)) throw playingElsewhere(await readSlots(change, id))
        const seen = { window, seenAt: new Date(now()) }
        await change.play.upsert({ where: { userId: id }, create: { userId: id, ...seen }, update: seen })
        return { build }
      })
    }),
    /** `DELETE /api/play`: «qui non si gioca più». Chi aveva già perso il posto non lo toglie all'altra finestra. */
    stopPlaying: (request: Request): Promise<Response> => accounts.withPlayer(request, async ({ id }) => {
      const { window } = await readJson(request, LEAVE, BODY)
      await database.play.deleteMany({ where: { userId: id, window } })
      return json({})
    }),
  }
}

const weight = (picture: Bytes | null): number => picture?.length ?? 0
/** Quella copia è già arrivata, o è già stata eliminata: dice che cosa c'è adesso. */
const done = ({ shown }: Slot): SaveAnswer => ({ now: shown?.save ?? null, savedAt: shown?.savedAt ?? null })
const knows = (slots: Slots, code: Uuid): boolean => ([1, 2, 3] as const).some((number) => slots[number].past.includes(code))
/** Nello slot non c'è la copia di cui si credeva di prendere il posto. Ciò che c'è lo si mostra: sceglierà il giocatore. */
function newer(slot: SlotNumber, { shown, past, games }: Slot, saw: Uuid | null, game?: Uuid): Refused {
  return new Refused({ code: 'NEWER_COPY', slot, now: shown, knew: (saw !== null && past.includes(saw)) || (game !== undefined && games.includes(game)) })
}
