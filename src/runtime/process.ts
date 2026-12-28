// Il processo delle regole: riceve le buste della pagina e risponde con le sue (docs/tecnica/formati.md, 9). Qui non c'è niente del
// browser, nemmeno l'ora: quanti passi fare glielo dice chi lo fa andare (loop.ts). Così in Node si prova tutto, un passo alla volta.
import { DAY, MINUTE, STEP } from '../catalog'
import { CannotOpen, advance, apply, checkAccounts, createGame, pack, pageOf, skippingTo, snapshot, summaryOf, takeFrame, unpack, type Problem, type SavedGame, type State } from '../rules'
import type { Time } from '../shared/basics'
import type { Command } from '../shared/commands'
import type { FromRules, GameCopy, PageState, ToRules } from '../shared/envelopes'
import type { PageBase, PageRequest } from '../shared/pages'

/** Una mossa del giornale: che cosa ha fatto il giocatore, e quando (docs/tecnica/regole.md, 11). */
export interface Move { readonly at: Time; readonly command: Command }
/** Il file di una partita: ciò che scrivono le regole, più la versione del gioco e ciò che è della pagina (docs/tecnica/salvataggi.md, 2). */
export interface GameFile extends SavedGame { readonly build: string; readonly page: PageState | null }

export interface ProcessParts {
  readonly post: (message: FromRules, give: ArrayBuffer[]) => void
  readonly report: (error: unknown) => void
  /** La versione del gioco. */
  readonly build: string
  readonly readPage: (state: State, request: PageRequest) => PageBase | null
  /** I controlli a ogni minuto di gioco. Solo in sviluppo (docs/tecnica/regole.md, 12). */
  readonly check: ((state: State) => readonly Problem[]) | null
}

/** Una pagina del tablet tenuta aperta. `last`: ciò che si è detto l'ultima volta; `null` se ancora niente. */
interface Watch { readonly page: PageRequest; last: string | null; broken: boolean }

/** Ogni quanto si guarda se una pagina è cambiata: al massimo quattro volte al secondo (docs/TECNICA.md, 6). */
const PAGES_EVERY = MINUTE / 4
/** Quanto è grande un blocco di tratti: ci stanno 128 persone. Se non bastano le regole ne fanno uno più grande. */
const BLOCK = 4_096
/** Quanti blocchi tornati indietro si tengono da parte. Di solito in giro ce n'è uno solo. */
const SPARES = 4

/** Un controllo che non torna. */
class Unsound extends Error {
  constructor(readonly code: string, message: string) { super(message) }
}

export class RulesProcess {
  /** Come si apre una partita pronta. C'è solo nel processo delle pagine di sviluppo (docs/TECNICA.md, 12). */
  openReady: ((name: string) => State) | null = null

  private state: State | null = null
  private stopped = false
  private visible = true
  /** La pausa del giocatore, come l'ha detta l'ultimo messaggio. Una partita si apre ferma (PA-48). */
  private paused = true
  private step = 0
  private pace = 1
  /** Il giornale delle mosse, dall'ultima copia fatta o aperta. */
  private moves: Move[] = []
  private readonly watched = new Map<string, Watch>()
  private pagesDue: Time = 0
  private readonly spares: ArrayBuffer[] = []
  /** Le copie chieste mentre un salto corre: si fanno appena è arrivato. */
  private readonly copies: Extract<ToRules, { kind: 'save' }>[] = []

  constructor(private readonly parts: ProcessParts) {}

  /** Se il tempo deve scorrere: una partita aperta, senza pausa, con la pagina davanti (PA-43, PA-46). */
  get running(): boolean { return this.state !== null && !this.stopped && this.visible && !this.paused && !this.skipping }
  /** Se un salto è cominciato e non è ancora arrivato. Va avanti anche in pausa e con la pagina nascosta: non si ferma a metà (PA-84). */
  get skipping(): boolean { return this.state !== null && !this.stopped && skippingTo(this.state) !== null }

  /** Una busta della pagina. Si risponde in ordine, prima di guardare la seguente. */
  hear(message: ToRules): void { this.guard(message.kind, () => this.answer(message)) }

  /** Il tempo passa: tanti passi, e un messaggio solo alla vista. */
  run(steps: number, pace: number): void {
    this.guard('time', () => {
      const state = this.opened()
      this.pace = pace
      this.advance(state, state.now + steps * STEP)
      this.sendFrame(state)
      if (state.now >= this.pagesDue) this.sendPages(state)
    })
  }

  /**
   * Un pezzo di salto: un minuto dopo l'altro, finché `enough` non dice che il pezzo è finito. *Perché a pezzi:* fra l'uno e l'altro si dice a
   * che ora si è arrivati (SC-137). Alla vista intanto non si manda niente: alla fine parte lo stato completo.
   */
  skip(enough: () => boolean): void {
    this.guard('skip', () => {
      const state = this.opened(), until = skippingTo(state)
      if (until === null) return
      do this.advance(state, Math.min(until, state.now + MINUTE)); while (this.skipping && !enough())
      this.parts.post({ kind: 'skipping', now: state.now, until }, [])
      if (this.skipping) return void takeFrame(state)               // le novità non le aspetta nessuno: tenerle farebbe solo crescere la memoria
      this.parts.post({ kind: 'snapshot', snapshot: this.everything(state) }, [])
      this.sendPages(state)
      for (const { n, page } of this.copies.splice(0)) this.answer({ kind: 'save', n, page })
    })
  }
  private advance(state: State, until: Time): void {
    const before = state.now
    advance(state, until)
    if (Math.floor(state.now / MINUTE) > Math.floor(before / MINUTE)) this.checkAll(state)
    const day = Math.floor(state.now / DAY)                         // il giorno che si è appena chiuso: il primo è l'1 (PA-50)
    if (day > Math.floor(before / DAY)) this.checkDay(state, day)
  }

  /**
   * Un errore ferma le regole: da lì in poi non si salva più niente, perché lo stato potrebbe essere rovinato (docs/TECNICA.md, 8). Il
   * codice arriva fino alle segnalazioni del sito: è una parola nostra, che dice che cosa si stava facendo, mai il nome di una classe.
   */
  private guard(doing: ToRules['kind'] | 'time' | 'skip', work: () => void): void {
    if (this.stopped) return
    try {
      work()
    } catch (error) {
      this.stopped = true
      this.parts.report(error)
      const { step, moves } = this
      const code = error instanceof Unsound ? error.code : doing, message = error instanceof Error ? error.message : String(error)
      this.parts.post({ kind: 'stopped', code, step, message, moves }, [])
    }
  }

  private answer(message: ToRules): void {
    switch (message.kind) {
      case 'open': return this.open(message)
      case 'visible':
        if (message.on === this.visible) return
        this.visible = message.on
        // la vista deve sapere subito che il negozio si è fermato, o che riparte. Durante un salto glielo dirà lo stato completo
        if (this.state && !this.skipping) this.sendFrame(this.state)
        return
      case 'command': {
        const state = this.opened(), at = state.now, reply = apply(state, message.command)
        if (reply.ok) this.moves.push({ at, command: message.command })
        this.parts.post({ kind: 'reply', n: message.n, reply }, [])
        const until = skippingTo(state)
        if (until !== null) return this.parts.post({ kind: 'skipping', now: state.now, until }, [])
        // anche in pausa ciò che cambia si vede subito (PA-44); un comando può essere la pausa stessa
        this.sendFrame(state)
        return this.sendPages(state)
      }
      case 'watch': {
        const watch: Watch = { page: message.page, last: null, broken: false }
        this.watched.set(message.key, watch)
        if (this.state) this.sendPage(this.state, message.key, watch)
        return
      }
      case 'unwatch':
        this.watched.delete(message.key)
        return
      case 'resync': return this.parts.post({ kind: 'snapshot', snapshot: this.everything(this.opened()) }, [])
      case 'save': {
        if (this.skipping) return void this.copies.push(message)    // docs/tecnica/salvataggi.md, 5
        const copy = this.copy(this.opened(), message.page)
        return this.parts.post({ kind: 'saved', n: message.n, ...copy }, [copy.bytes.buffer])
      }
      case 'saveTo': {
        const copy = this.copy(this.opened(), message.page)
        return message.to.postMessage(copy, [copy.bytes.buffer])
      }
      case 'spare':
        if (message.segments.byteLength >= BLOCK && this.spares.length < SPARES) this.spares.push(message.segments)
    }
  }

  private opened(): State {
    if (!this.state) throw new Error('regole: prima si apre una partita')
    return this.state
  }

  private open(message: Extract<ToRules, { kind: 'open' }>): void {
    if (this.state) throw new Error('regole: una partita è già aperta')
    let game: { readonly state: State; readonly page: PageState | null }
    try {
      game = this.gameOf(message)
    } catch (error) {
      if (!(error instanceof CannotOpen)) throw error
      this.parts.report(error)
      return this.parts.post({ kind: 'cannotOpen', why: error.why }, [])
    }
    const { state, page } = game
    this.state = state
    this.parts.post({ kind: 'opened', snapshot: this.everything(state), page }, [])
    this.sendPages(state)
  }
  private gameOf({ saved, start, ready }: Extract<ToRules, { kind: 'open' }>): { readonly state: State; readonly page: PageState | null } {
    if (ready !== undefined) {
      if (!this.openReady) throw new Error('regole: le partite pronte ci sono solo nelle pagine di sviluppo')
      return { state: this.openReady(ready), page: null }
    }
    if (saved) {
      const file = readFile(saved)
      return { state: unpack(file), page: pageOf(file.page) }
    }
    if (!start) throw new Error('regole: non è detto quale partita aprire')
    return { state: createGame(start), page: null }
  }

  /** Lo stato completo. Le novità che aspettavano sono già lì dentro: dirle ancora farebbe entrare due volte la stessa persona. */
  private everything(state: State): Extract<FromRules, { kind: 'snapshot' }>['snapshot'] {
    takeFrame(state)
    const all = snapshot(state)
    this.paused = all.paused
    return { ...all, step: this.step, pace: this.pace, paused: all.paused || !this.visible }
  }
  private sendFrame(state: State): void {
    const news = takeFrame(state, this.spares.pop() ?? new ArrayBuffer(BLOCK))
    this.paused = news.paused
    this.step += 1
    this.parts.post({ kind: 'frame', frame: { ...news, step: this.step, pace: this.pace, paused: news.paused || !this.visible } }, [news.segments])
  }

  /** Le pagine che sono cambiate. */
  private sendPages(state: State): void {
    for (const [key, watch] of this.watched) this.sendPage(state, key, watch)
    this.pagesDue = state.now + PAGES_EVERY
  }
  private sendPage(state: State, key: string, watch: Watch): void {
    if (watch.broken) return
    let page: PageBase | null = null
    try {
      page = this.parts.readPage(state, watch.page)
    } catch (error) {
      // una pagina guarda e basta: se si rompe si chiude lei, e il negozio va avanti (docs/TECNICA.md, 8)
      watch.broken = true
      this.parts.report(error)
    }
    const now = JSON.stringify(page && { ...page, at: 0 })          // è cambiata solo l'ora: non è una novità
    if (now === watch.last) return
    watch.last = now
    this.parts.post({ kind: 'page', key, page }, [])
  }

  /**
   * Ciò che si salva si riapre subito, come farebbe chi continua la partita: se non si riapre non si manda, e le regole si fermano. *Perché:*
   * una partita rovinata non deve mai prendere il posto di una buona (docs/tecnica/salvataggi.md, 2).
   */
  private copy(state: State, page: PageState | null): GameCopy {
    const { build } = this.parts, file: GameFile = { ...pack(state), build, page }, bytes = new TextEncoder().encode(JSON.stringify(file))
    unpack(readFile(bytes))
    this.moves = []                                                 // con questa copia le mosse di prima non servono più
    return { bytes, summary: { ...summaryOf(state), build } }
  }

  private checkAll(state: State): void {
    const [problem] = this.parts.check?.(state) ?? []
    if (problem) throw new Unsound(problem.rule, `${problem.rule}: ${problem.says}`)
  }
  /** A mezzanotte si rifanno i conti della merce e dei soldi. Se non tornano si dice, e la partita va avanti (docs/tecnica/regole.md, 12). */
  private checkDay(state: State, day: number): void {
    for (const code of new Set(checkAccounts(state).map(({ rule }) => rule))) this.parts.post({ kind: 'checkFailed', code, day }, [])
  }
}

/** Il testo di un file salvato. Che ci sia tutto, e che i conti tornino, lo guarda `unpack`. */
function readFile(bytes: Uint8Array<ArrayBuffer>): GameFile {
  let file: unknown
  try {
    file = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch (cause) {
    throw new CannotOpen('broken', 'salvataggi: il file non si legge', { cause })
  }
  if (typeof file !== 'object' || file === null) throw new CannotOpen('broken', 'salvataggi: nel file non c’è una partita')
  return file as GameFile
}
