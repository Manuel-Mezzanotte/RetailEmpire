// Il processo dei salvataggi: comprime, conserva nel browser, spedisce e riapre (docs/tecnica/salvataggi.md, 4 e 5). Qui non c'è niente del
// browser: memoria, rete e orologio li riceve. Così in Node si provano anche ventimila storie a caso.
import type { GameCopy } from '../shared/envelopes'
import { packSave, pictureType, SAVE_LIMITS, type SaveAnswer, type SaveHeader, type SiteRefusal, type SlotNumber, type StoredSave, type Uuid } from '../shared/saves'
import type { Files } from './file'
import type { Asking, ByHand, Chosen, FreshCopy, FromSaves, Kept, Opening, Question, Questions, Room, SavesState, ShownCopy, SlotsView, ToSaves } from './messages'
import { added, changed, confirmed, newest, removed, waitingFor, type Bytes, type Row } from './rows'
import { Shelf, type Disk } from './shelf'
import type { Reply, SiteLink } from './site'

export interface SavesParts {
  readonly player: string
  /** Il codice di questa finestra. Vive quanto lei. */
  readonly window: Uuid
  readonly disk: Disk
  readonly site: SiteLink
  readonly files: Files
  /** I codici delle finestre aperte in questo browser, questa compresa. */
  readonly windows: () => Promise<ReadonlySet<Uuid>>
  readonly now: () => number
  /** Chiama `run` fra tanti millisecondi. Restituisce ciò che lo annulla. */
  readonly after: (time: number, run: () => void) => () => void
  readonly uuid: () => Uuid
  readonly post: (message: FromSaves, give: ArrayBuffer[]) => void
  readonly report: (error: unknown) => void
}

/** Una partita aperta. Gioca sempre nello slot 1 (PA-96). */
interface Game {
  readonly game: Uuid
  /** La copia di cui la prossima prende il posto: l'ultima confermata, o quella che il giocatore ha accettato di perdere. */
  after: Uuid | null
  /** In quale copia è stata conservata la partita di prima (PA-118). */
  kept: Uuid | null
  /** L'ultima copia per lo slot 1 fatta o aperta (PA-97). */
  base: Uuid | null
  /** Se quella copia aspetta ancora, la prossima prende il suo posto. Il codice resta anche dopo che è arrivata. */
  row: Uuid | null
  /** L'impronta di quella copia; null se ancora non ce n'è una: la prima si scrive in ogni caso (PA-30, PA-96). */
  print: string | null
}
/** Di che cosa prende il posto la prima copia di una partita appena aperta. */
type Place = Pick<Game, 'after' | 'kept' | 'row'>
/** Una copia da riaprire, compressa. */
interface Found { readonly save: Uuid; readonly base: Uuid | null; readonly file: Bytes }
/** Com'è finito un invio. `asks`: nello slot c'è altro, e deve scegliere il giocatore; `refused`: è un difetto nostro, e non si riprova. */
type Sent = 'done' | 'later' | 'asks' | 'refused'

/** Quanto si aspetta prima di riprovare, in millisecondi, se il sito non dice altro. */
const RETRY = 30_000
/** Quante volte si rimanda subito una richiesta, quando la risposta dice come correggerla o si è persa. */
const TRIES = 6
/** Fra una richiesta persa e la sua ripetizione, in millisecondi. */
const AGAIN = 3_000
const SLOTS = [1, 2, 3] as const

/** Il sito non ha risposto. */
class Silent extends Error {}

export class SavesProcess {
  private readonly shelf: Shelf
  /** I tre slot come li ha detti il sito, corretti con ciò che ha confermato dopo. */
  private slots: readonly (StoredSave | null)[] | null = null
  private windows: ReadonlySet<Uuid> = new Set()
  private readonly games = new Map<number, Game>()
  private plays = 0

  private readonly asked = new Map<number, AbortController>()
  /** Le modifiche alle righe, e le copie nuove: una per volta, in ordine. */
  private changing: Promise<unknown> = Promise.resolve()
  private copying: Promise<unknown> = Promise.resolve()

  private readonly flights = new Map<Uuid, Promise<Sent>>()
  private sending = false
  /** L'invio in corso, o l'ultimo: finisce quando non c'è più niente da mandare, o quando una copia non è arrivata. */
  private round: Promise<void> = Promise.resolve()
  private cancelRetry: (() => void) | null = null
  /** L'ultimo tentativo non è riuscito, e fra quanto si riprova se il sito l'ha detto. */
  private failed = false
  private wait: number | null = null
  private diskFull = false
  /** L'ultima copia non si è potuta nemmeno preparare. */
  private unfit = false
  /**
   * Le copie che non partono più da sole: nel loro slot c'è altro, oppure il sito non può prenderle per un difetto nostro. `again`: si riprova
   * una volta, e intanto la domanda resta.
   */
  private readonly held = new Map<Uuid, { readonly there: StoredSave | null; readonly again?: true } | 'refused'>()
  private savedAt: string | null = null

  private saidSlots = ''
  private saidState = ''
  private over = false

  constructor(private readonly parts: SavesParts) {
    const { disk, player, report } = parts
    this.shelf = new Shelf({ disk, player, report, within: (time, work) => this.within(time, work) })
  }

  hear(message: Exclude<ToSaves, { kind: 'start' }>): void {
    switch (message.kind) {
      case 'forget': return this.asked.get(message.n)?.abort()
      case 'leave':
        this.games.delete(message.play)
        return this.go()
      case 'online': return this.go()
      default: return this.answer(message)
    }
  }
  /** Da qui in poi non parte più niente. */
  end(): void {
    this.over = true
    this.cancelRetry?.()
    for (const stop of this.asked.values()) stop.abort()
  }

  private answer(question: Question): void {
    const { n } = question, stop = new AbortController()
    this.asked.set(n, stop)
    this.reply(question, stop.signal).then(
      (reply) => {
        this.asked.delete(n)
        // chi riceve la risposta deve sapere già che cosa è cambiato
        this.say()
        const heavy = reply instanceof Uint8Array ? reply : typeof reply === 'object' && reply && 'saved' in reply ? reply.saved : null
        this.parts.post({ kind: 'reply', n, reply }, heavy ? [heavy.buffer] : [])
      },
      (error: unknown) => {
        this.asked.delete(n)
        this.say()
        // il motivo lo segnala chi ha chiesto; se non c'è più, lo si segnala qui
        if (!stop.signal.aborted) return this.parts.post({ kind: 'failed', n, message: error instanceof Error ? error.message : String(error) }, [])
        if (error !== stop.signal.reason) this.parts.report(error)
      },
    ).catch(this.parts.report)
  }
  private reply(question: Question, stop: AbortSignal): Promise<Questions[keyof Questions]['reply']> {
    switch (question.kind) {
      case 'look': return this.look(stop)
      case 'picture': return this.picture(question.slot, question.save, stop)
      case 'begin': return this.begin(question.game, question.room, stop)
      case 'open': return this.reopen(question, stop)
      case 'choose': return this.choose(question)
      case 'send': return this.sendNow(stop)
      case 'copy': return this.copyInTurn(question.play, question.copy, question.byHand)
      // finché non arriva non fa aspettare le altre: se le regole si fermano, non arriva mai
      case 'copyFrom': return arrived(question.from).then((copy) => this.copyInTurn(question.play, { ...copy, picture: question.picture }, null))
    }
  }

  // ---------------------------------------------------------------- guardare

  /** Rilegge i tre slot. Se il sito non risponde, basta che ci sia qualcosa in questo browser. */
  private async look(stop: AbortSignal): Promise<SlotsView> {
    const listed = await this.list(stop)
    await this.refresh()
    if (!listed && this.shelf.rows.every((row) => !this.isFree(row)) && !this.slots) throw new Silent('il sito non risponde')
    // il sito ha riconosciuto l'account: solo adesso si toglie ciò che nessuno viene più a riprendere (PA-121)
    if (listed) this.parts.disk.enter(this.parts.player, this.parts.now(), this.windows).catch(this.parts.report)
    // si riprova anche con le copie che avevano fatto una domanda: intanto può essere passata
    for (const [save, why] of this.held) if (why !== 'refused') this.held.set(save, { ...why, again: true })
    this.go()
    return this.view()
  }
  private async picture(slot: SlotNumber, save: Uuid, stop: AbortSignal): Promise<Bytes | null> {
    if (this.shelf.rows.some((row) => row.save === save)) return (await this.shelf.file(save))?.picture?.slice() ?? null
    const reply = await this.parts.site.picture(slot, save, stop)
    if (reply.is === 'silence') throw new Silent('il sito non manda l’immagine')
    return reply.is === 'yes' ? reply.answer : null
  }

  private async list(stop: AbortSignal): Promise<boolean> {
    const reply = await orStop(stop, this.parts.site.list(stop))
    if (reply.is === 'yes') this.slots = reply.answer.slots
    return reply.is === 'yes'
  }
  private refresh(): Promise<void> {
    return this.turn(async () => {
      this.windows = await this.parts.windows()
      await this.shelf.look()
    })
  }
  /** Una copia di questa finestra, o rimasta da una chiusa. Quelle di una finestra aperta sono sue. */
  private isFree({ window }: Row): boolean { return window === this.parts.window || !this.windows.has(window) }
  /** La copia che aspetta qui per uno slot: la più nuova, se sono più d'una. */
  private waiting(slot: SlotNumber, rows = this.shelf.rows): Row | undefined { return newest(rows.filter((row) => row.slot === slot && this.isFree(row))) }
  private onSite(slot: SlotNumber): StoredSave | null { return this.slots?.[slot - 1] ?? null }

  private view(): SlotsView {
    const shown = (slot: SlotNumber, rows = this.shelf.rows): ShownCopy | null => {
      const row = this.waiting(slot, rows)
      return row ? shownRow(row) : this.onSite(slot)
    }
    const free = this.shelf.rows.filter((row) => this.isFree(row)).toSorted((a, b) => a.at - b.at)
    const latest = SLOTS.reduce<SlotNumber | null>((last, slot) => ((this.onSite(slot)?.savedAt ?? '') > (last ? this.onSite(last)?.savedAt ?? '' : '') ? slot : last), null)
    const asking = free.flatMap((row): readonly Asking[] => {
      const why = this.held.get(row.save), others = removed(this.shelf.rows, row.save)
      return why && why !== 'refused' ? [{ slot: row.slot, copy: shownRow(row), madeAt: new Date(row.at).toISOString(), there: why.there, lost: { 2: shown(2, others), 3: shown(3, others) } }] : []
    })
    return { slots: [shown(1), shown(2), shown(3)], last: newest(free)?.slot ?? latest, known: this.slots !== null, waiting: free.map(shownRow), asking }
  }

  // ---------------------------------------------------------------- aprire

  private async begin(game: Uuid, room: Room | null, stop: AbortSignal): Promise<Opening> {
    await this.copying
    return this.start(await this.makeRoom(room, null, stop), { game, base: null, print: null }, null)
  }

  /** Riapre una copia: quella che aspetta qui, o quella del sito. */
  private async reopen({ slot, save, room }: Extract<Question, { kind: 'open' }>, stop: AbortSignal): Promise<Opening> {
    await this.copying
    await this.refresh()
    const row = this.waiting(slot), found = row ? await this.fromHere(row) : await this.download(slot, stop)
    if (found?.save !== save) {
      if (!row) await this.list(stop)
      return this.changed()
    }
    // l'ultimo salvataggio confermato di questa partita: lei stessa, o quella da cui era andata avanti senza la rete
    const there = this.onSite(slot), savedAt = slot === 1 && there?.save === (row ? row.after : save) ? there?.savedAt ?? null : null
    let text: Bytes, game: Uuid
    try {
      text = await this.parts.files.open(found.file)
      game = gameOf(text)
    } catch (error) {
      this.parts.report(error)
      return { is: 'broken' }
    }
    this.setLast(found.file)
    // si va avanti dalla sua ultima copia: non si perde niente, e la prossima viene dopo di lei
    const place = slot === 1 ? { after: save, kept: null, row: row ? save : null } : await this.makeRoom(room, found, stop)
    return this.start(place, { game, base: slot === 1 ? save : found.base, print: slot === 1 ? await this.parts.files.print(text) : null }, text, savedAt)
  }
  private async fromHere({ save, base }: Row): Promise<Found> {
    const file = await this.shelf.file(save)
    // il browser non risponde, e intanto un'altra finestra può averla tolta
    if (!file) throw new Silent('il browser non ridà la copia')
    return { save, base, file: file.file }
  }
  private async download(slot: SlotNumber, stop: AbortSignal): Promise<Found | null> {
    const reply = await orStop(stop, this.parts.site.game(slot, stop))
    if (reply.is === 'silence') throw new Silent('il sito non manda la partita')
    if (reply.is === 'yes') {
      const known = this.onSite(slot)
      return { ...reply.answer, base: known?.save === reply.answer.save ? known.base : null }
    }
    if (reply.no.code === 'NOT_FOUND') return null
    throw new Error(`il sito non manda la partita: ${reply.no.code}`)
  }

  /** La partita è aperta, se la copia di cui prenderà il posto non se l'è presa intanto un'altra finestra. */
  private async start(place: Place | Opening, game: Omit<Game, keyof Place>, saved: Bytes | null, savedAt: string | null = null): Promise<Opening> {
    if ('is' in place) return place
    const play = ++this.plays, opened = await this.turn(async () => {
      const now = place.row === null ? place : await this.adopt(place.row)
      if (now) this.games.set(play, { ...game, ...now })
      return now !== null
    })
    if (!opened) return this.changed()
    this.savedAt = savedAt
    this.go()
    return { is: 'ready', play, saved }
  }
  /** Una copia rimasta da una finestra chiusa diventa di questa, com'è adesso. Null se è di un'altra finestra aperta. */
  private async adopt(save: Uuid): Promise<Place | null> {
    const { window } = this.parts
    this.windows = await this.parts.windows()
    await this.shelf.change((rows) => rows.map((row) => (row.save === save && row.window !== window && this.isFree(row) ? { ...row, window } : row)))
    const row = waitingFor(this.shelf.rows, save)
    // se non c'è più è perché è arrivata
    if (!row) return { after: save, kept: null, row: null }
    return row.window === window ? { after: row.after, kept: row.kept, row: row.save } : null
  }
  private async changed(): Promise<Opening> {
    await this.refresh()
    return { is: 'changed', view: this.view() }
  }

  /**
   * Fa posto nello slot 1 per un'altra partita (PA-29, PA-97). Restituisce di quale copia prenderà il posto, oppure perché non si può; in
   * quel caso non è cambiato niente. `coming`: la copia che si sta aprendo.
   */
  private async makeRoom(room: Room | null, coming: { readonly save: Uuid; readonly base: Uuid | null } | null, stop: AbortSignal): Promise<Place | Opening> {
    const listed = await this.list(stop)
    await this.refresh()
    const row = this.waiting(1), there = row?.save ?? this.onSite(1)?.save ?? null
    if (!listed && !row) throw new Silent('il sito non dice che cosa c’è nello slot 1')
    if (there === null) return { after: null, kept: null, row: null }
    const nothingLost = coming !== null && (there === coming.base || there === coming.save)
    if (!nothingLost) {
      if (room?.saw !== there) return this.changed()
      if (room.keepIn) return this.keep(there, room.keepIn, stop)
    }
    return { after: there, kept: null, row: row ? there : null }
  }
  /** Conserva la partita dello slot 1 in un altro slot (PA-118): la copia la fa il sito, quindi prima deve essere arrivata. */
  private async keep(there: Uuid, { slot, saw }: NonNullable<Room['keepIn']>, stop: AbortSignal): Promise<Place | Opening> {
    const { site, uuid, window } = this.parts
    for (const number of [1, slot] as const) {
      const row = this.waiting(number)
      if (row && (await orStop(stop, this.send(row.save))) !== 'done') return { is: 'notKept' }
    }
    if (!(await this.list(stop))) return { is: 'notKept' }
    if (this.onSite(1)?.save !== there || (this.onSite(slot)?.save ?? null) !== saw) return this.changed()
    const save = uuid()
    for (let i = 0; i < TRIES; i++) {
      const reply = await orStop(stop, site.copy({ save, from: 1, to: slot, saw: { from: there, to: saw }, window }, stop))
      if (reply.is === 'yes') {
        this.settle(slot, { ...this.onSite(1) as StoredSave, save, base: there }, reply.answer)
        return { after: there, kept: save, row: null }
      }
      if (reply.is === 'no') {
        if (reply.no.code !== 'NEWER_COPY') return { is: 'notKept' }
        // la domanda si rifà: deve mostrare ciò che c'è adesso
        await this.list(stop)
        return this.changed()
      }
      // la risposta può essersi persa: con lo stesso codice il sito non copia due volte
      await orStop(stop, new Promise<void>((next) => { this.parts.after(AGAIN, next) }))
    }
    return { is: 'notKept' }
  }

  // ---------------------------------------------------------------- salvare

  /** Comprimere dura: la copia fatta dopo non deve arrivare prima. */
  private copyInTurn(play: number, copy: FreshCopy, byHand: ByHand | null): Promise<Kept> {
    const mine = this.copying.then(() => this.copy(play, copy, byHand))
    this.copying = settled(mine)
    return mine
  }
  private async copy(play: number, { bytes, summary, picture: seen }: FreshCopy, byHand: ByHand | null): Promise<Kept> {
    const { files, player, uuid, window, now } = this.parts, game = this.games.get(play), slot = byHand?.slot ?? 1, picture = this.fit(seen)
    if (!game) return 'left'
    const print = await files.print(bytes)
    // non è cambiato niente: la copia di prima vale ancora
    if (slot === 1 && print === game.print) {
      this.go()
      return 'kept'
    }
    const file = await this.pack(bytes), save = uuid()
    const kept = await this.turn(async () => {
      this.windows = await this.parts.windows()
      const { after, kept, base, game: code } = game, saw = byHand?.saw ?? null
      const fresh = { save, base, game: code, window, name: slot === 1 ? null : byHand?.name ?? null, summary, player, slot, byHand: slot !== 1, picture: picture !== null }
      await this.shelf.change((rows) => {
        if (slot === 1) return added(rows, { ...fresh, after, kept }, rows.find((row) => row.save === game.row), now())
        const waiting = this.waiting(slot, rows)
        // si sostituisce solo ciò che si è visto: se intanto lì c'è altro, la conferma si rifà
        if ((waiting?.save ?? this.onSite(slot)?.save ?? null) !== saw && !rows.some((row) => row.save === save)) return rows
        return added(rows, { ...fresh, after: saw, kept: null }, waiting, now())
      }, { save, picture, file })
      if (!this.shelf.rows.some((row) => row.save === save)) return false
      if (slot === 1) Object.assign(game, { base: save, row: save, print })
      return true
    })
    if (kept) this.setLast(file)
    this.go()
    return kept ? 'kept' : 'changed'
  }
  /** Un'immagine non ferma mai un salvataggio: se il sito non la prenderebbe, la copia parte senza (salvataggi.md, 2). */
  private fit(picture: Bytes | null): Bytes | null {
    if (!picture || (picture.length <= SAVE_LIMITS.picture && pictureType(picture))) return picture
    this.parts.report(new Error(`salvataggi: il sito non prenderebbe questa immagine, di ${picture.length} byte`))
    return null
  }
  private async pack(text: Bytes): Promise<Bytes> {
    this.unfit = true
    const file = await this.parts.files.pack(text)
    this.unfit = false
    return file
  }
  /** L'ultima copia fatta o aperta: serve solo a rifare un errore, e se non si riesce a scriverla si va avanti. */
  private setLast(file: Bytes): void {
    const { disk, window, player, report } = this.parts
    disk.setLast({ window, player, file }, this.windows).catch(report)
  }

  /** Il giocatore ha scelto fra la sua copia e ciò che c'è sul sito (PA-108, PA-121). Finché non sceglie, la sua resta in questo browser. */
  private choose({ save, saw, choice }: Extract<Question, { kind: 'choose' }>): Promise<Chosen> {
    const { uuid, window, now } = this.parts
    return this.turn(async () => {
      this.windows = await this.parts.windows()
      const why = this.held.get(save), file = await this.shelf.file(save)
      if (!why || why === 'refused' || (why.there?.save ?? null) !== saw || !file) return 'changed'
      if (choice === 'drop') await this.shelf.change((rows) => removed(rows, save))
      else if (choice === 'back') await this.shelf.change((rows) => changed(rows, save, { after: null }))
      else {
        // nasce nella stessa scrittura che toglie questa: in nessun momento manca da tutte e due le parti
        const { slot, saw: lost } = choice.keepIn, copy = uuid()
        await this.shelf.change((rows) => {
          const row = rows.find((other) => other.save === save), others = removed(rows, save), waiting = this.waiting(slot, others)
          if (!row || (waiting?.save ?? this.onSite(slot)?.save ?? null) !== lost) return rows
          return added(others, { ...row, save: copy, slot, after: lost, base: save, kept: null, window, name: null, byHand: true }, waiting, now())
        }, { ...file, save: copy })
        if (!this.shelf.rows.some((row) => row.save === copy)) return 'changed'
      }
      this.held.delete(save)
      return 'done'
    }).finally(() => this.go())
  }

  // ---------------------------------------------------------------- spedire

  /** Dice com'è cambiato qualcosa, e spedisce ciò che aspetta: una copia per volta, dalla più vecchia. */
  private go(): void {
    this.say()
    if (this.sending || this.over) return
    this.sending = true
    this.cancelRetry?.()
    this.cancelRetry = null
    this.round = this.sendAll().catch(this.parts.report).then(() => this.say())
  }
  private async sendAll(): Promise<void> {
    try {
      for (let row = this.next(); row && !this.over; row = this.next()) {
        const sent = await this.send(row.save).catch((error: unknown): Sent => {
          this.parts.report(error)
          return 'later'
        })
        if (sent === 'later') {
          this.failed = true
          return this.retryIn(this.wait ?? RETRY)
        }
        this.say()
      }
    } finally {
      // nello stesso istante in cui non c'è più niente da mandare: una copia che nasce subito dopo trova la strada libera
      this.sending = false
    }
  }
  /** Se è arrivato tutto. Un tentativo non riuscito si sa subito, senza aspettare che si riprovi. */
  private async sendNow(stop: AbortSignal): Promise<boolean> {
    this.go()
    await orStop(stop, this.round)
    return this.mine().length === 0
  }
  private retryIn(time: number): void {
    if (this.over) return
    this.cancelRetry = this.parts.after(time, () => {
      this.cancelRetry = null
      this.go()
    })
  }

  /** Le copie che partono da qui. Mentre si gioca solo l'ultima di questa partita e quelle fatte a mano; dal menu tutte. */
  private mine(): readonly Row[] {
    const games = [...this.games.values()]
    return this.shelf.rows.filter((row) => this.isFree(row) && (games.length === 0 || (row.window === this.parts.window && (row.byHand || games.some((game) => game.row === row.save)))))
  }
  private next(): Row | undefined { return this.mine().filter(({ save }) => this.goes(save)).reduce<Row | undefined>((first, row) => (first && first.at <= row.at ? first : row), undefined) }

  private goes(save: Uuid): boolean {
    const why = this.held.get(save)
    return why === undefined || (why !== 'refused' && why.again === true)
  }

  private send(save: Uuid): Promise<Sent> {
    const flight = this.flights.get(save) ?? this.deliver(save).finally(() => { this.flights.delete(save) })
    this.flights.set(save, flight)
    return flight
  }
  private async deliver(save: Uuid): Promise<Sent> {
    for (let i = 0; i < TRIES; i++) {
      const ready = await this.turn(async () => {
        const wanted = waitingFor(this.shelf.rows, save)?.save
        if (wanted === undefined) return null
        // prima si segna che parte, poi parte: se la risposta si perde, chi prende il suo posto deve saperlo
        await this.shelf.change((rows) => (rows.some((row) => row.save === wanted && !row.tried) ? changed(rows, wanted, { tried: true }) : rows))
        const row = this.shelf.rows.find((other) => other.save === wanted)
        return row ? { row, file: await this.shelf.file(wanted) } : null
      })
      // arrivata, da qui o da un'altra finestra
      if (!ready) return 'done'
      const { row, file } = ready
      if (!file) {
        // un'altra finestra può averla già tolta: si rilegge
        if (!(await this.turn(() => this.shelf.look()))) return 'later'
        if (!this.shelf.rows.some((other) => other.save === row.save)) continue
        this.parts.report(new Error('salvataggi: di una copia che aspetta è rimasta solo la riga'))
        this.held.set(row.save, 'refused')
        return 'refused'
      }
      const reply = await this.parts.site.put(row.slot, packSave(headerOf(row, this.parts.window), file.picture, file.file))
      const heard = await this.turn(() => this.hearSite(row, reply))
      if (heard !== 'again') return heard
    }
    return 'later'
  }

  /** Che cosa si fa con la risposta: la tabella di salvataggi.md, 4. */
  private async hearSite(row: Row, reply: Reply<SaveAnswer>): Promise<Sent | 'again'> {
    this.wait = reply.is === 'no' && reply.wait !== null ? reply.wait * 1_000 : null
    this.diskFull = reply.is === 'no' ? reply.no.code === 'DISK_FULL' : this.diskFull && reply.is === 'silence'
    if (reply.is === 'silence') return 'later'
    if (reply.is === 'yes') {
      this.failed = false
      await this.arrived(row, reply.answer)
      return 'done'
    }
    switch (reply.no.code) {
      case 'NEWER_COPY': return this.newer(row, reply.no)
      // il disco pieno, troppe richieste, un'altra finestra che gioca, l'accesso finito: può passare
      case 'DISK_FULL': case 'BUSY': case 'UNAVAILABLE': case 'TOO_MANY_REQUESTS': case 'PLAYING_ELSEWHERE': case 'AUTH_REQUIRED': case 'ACCOUNT_CHANGED': return 'later'
      default:
        this.parts.report(new Error(`salvataggi: il sito non può prendere una copia (${reply.no.code})`))
        this.held.set(row.save, 'refused')
        return 'refused'
    }
  }
  private async arrived(row: Row, answer: SaveAnswer): Promise<void> {
    const there = answer.now === row.save, { rows } = this.shelf
    // se nello slot adesso c'è altro la copia è arrivata lo stesso, ma nessuno va avanti da lei
    const heirs = there ? [...this.games.values()].filter((game) => game.row === row.save || rows.find(({ save }) => save === game.row)?.sent.includes(row.save)) : []
    await this.shelf.change((all) => (there ? confirmed(all, row.save) : removed(all, row.save)))
    for (const game of heirs) if (row.slot === 1) Object.assign(game, { after: row.save, kept: null })
    if (!there) return
    this.savedAt = answer.savedAt
    const { save, base, name, summary, picture } = row
    this.settle(row.slot, { save, base, name, summary, picture, savedAt: '' }, answer)
  }
  private async newer(row: Row, { now, knew }: Extract<SiteRefusal, { code: 'NEWER_COPY' }>): Promise<Sent | 'again'> {
    if (this.slots) this.slots = this.slots.map((copy, i) => (i === row.slot - 1 ? now : copy))
    const target = waitingFor(this.shelf.rows, row.save)
    if (!target) return 'done'
    if (now === null ? knew : !target.sent.includes(now.save)) {
      this.held.set(target.save, { there: now })
      return 'asks'
    }
    // è una delle sue, arrivata senza che qui si sapesse; oppure lo slot è vuoto, e il sito questa partita non l'ha mai vista
    this.held.delete(target.save)
    await this.shelf.change((rows) => (now ? confirmed(rows, now.save) : changed(rows, target.save, { after: null })))
    return 'again'
  }
  /** Il sito ha detto che in uno slot adesso c'è questa copia. */
  private settle(slot: SlotNumber, copy: StoredSave, { savedAt }: SaveAnswer): void {
    if (this.slots && savedAt !== null) this.slots = this.slots.map((other, i) => (i === slot - 1 ? { ...copy, savedAt } : other))
  }

  // ---------------------------------------------------------------- dire

  private state(): SavesState {
    const mine = this.mine(), first = [...this.games.values()].some(({ print }) => print === null)
    const stuck = this.failed || mine.some(({ save }) => this.held.has(save))
    return {
      word: this.unfit || (mine.length > 0 && stuck) ? 'unsynced' : mine.length > 0 || first ? 'waiting' : 'saved',
      savedAt: this.savedAt,
      failing: this.unfit || (mine.length > 0 && (this.diskFull || mine.some(({ save }) => this.held.get(save) === 'refused' || (this.failed && !this.shelf.stored(save))))),
    }
  }
  /** Alla pagina arriva solo ciò che è cambiato. */
  private say(): void {
    if (this.over) return
    for (const save of this.held.keys()) if (!this.shelf.rows.some((row) => row.save === save)) this.held.delete(save)
    const state = this.state(), view = this.view(), stateNow = JSON.stringify(state), viewNow = JSON.stringify(view)
    if (stateNow !== this.saidState) this.parts.post({ kind: 'state', state }, [])
    if (viewNow !== this.saidSlots) this.parts.post({ kind: 'slots', view }, [])
    this.saidState = stateNow
    this.saidSlots = viewNow
  }

  // ---------------------------------------------------------------- aspettare

  /** Una modifica alla volta: chi legge le righe e poi decide non deve trovarsele cambiate sotto. */
  private turn<Result>(work: () => Promise<Result>): Promise<Result> {
    const mine = this.changing.then(work)
    this.changing = settled(mine)
    return mine
  }
  private within<Result>(time: number, work: Promise<Result>): Promise<Result> {
    return new Promise((resolve, reject) => {
      const cancel = this.parts.after(time, () => reject(new Error(`salvataggi: il browser non ha risposto in ${time / 1_000} secondi`)))
      work.finally(cancel).then(resolve, reject)
    })
  }
}

/** Quando un lavoro è finito, comunque sia andato: com'è andato lo guarda chi l'ha chiesto. */
const settled = (work: Promise<unknown>): Promise<unknown> => Promise.allSettled([work])

/** La copia che arriva da un canale. Ne arriva una sola, e il canale si chiude. */
const arrived = (from: MessagePort): Promise<GameCopy> => new Promise((done) => {
  from.onmessage = ({ data }: MessageEvent<GameCopy>) => {
    from.close()
    done(data)
  }
})

/** Aspetta una risposta, finché chi l'ha chiesta non si stanca. */
function orStop<Result>(stop: AbortSignal, work: Promise<Result>): Promise<Result> {
  stop.throwIfAborted()
  return new Promise((resolve, reject) => {
    const give = (): void => reject(stop.reason as Error)
    stop.addEventListener('abort', give, { once: true })
    work.finally(() => stop.removeEventListener('abort', give)).then(resolve, reject)
  })
}

const shownRow = ({ save, base, name, summary, picture }: Row): ShownCopy => ({ save, base, name, summary, picture, savedAt: null })
const headerOf = ({ save, after, base, kept, game, name, summary }: Row, window: Uuid): Omit<SaveHeader, 'picture' | 'file'> => ({ save, after, base, kept, game, window, name, summary })

/** Il codice della partita, che è scritto nel suo testo (salvataggi.md, 2). */
function gameOf(text: Bytes): Uuid {
  const file: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(text))
  const game: unknown = typeof file === 'object' && file !== null ? Reflect.get(file, 'game') : undefined
  if (typeof game !== 'string') throw new Error('salvataggi: nel file non c’è il codice della partita')
  return game
}
