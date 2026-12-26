// La porta del processo delle regole, dalla parte della pagina: delle regole la pagina usa solo questa (docs/TECNICA.md, 13, punto 7).
// Quali buste passano sul filo lo dice docs/tecnica/formati.md, 9. Qui c'è come la pagina le chiede. In fondo al filo c'è il
// processo vero, oppure le regole finte: per la pagina è lo stesso.
import type { Command } from '../shared/commands'
import type { FromRules, GameCopy, NewGame, PageState, ToRules } from '../shared/envelopes'
import type { PageBase, PageRequest } from '../shared/pages'
import type { Reply } from '../shared/reasons'

/** Che partita si apre: una nuova, il testo di una salvata, o una pronta, che c'è solo nelle pagine di sviluppo. */
export type GameToOpen = Readonly<{ start: NewGame } | { saved: Uint8Array<ArrayBuffer> } | { ready: string }>
/** Com'è andata. Se non si apre, il salvataggio resta com'è (PA-119). */
export type Opened = Extract<FromRules, { kind: 'opened' | 'cannotOpen' }>
/**
 * Ciò che le regole dicono da sole. Dopo `stopped` non arriva più niente, e non si salva più niente (docs/TECNICA.md, 8). Con
 * `checkFailed` invece si va avanti: la pagina ci aggiunge la versione del gioco e lo manda al sito (docs/tecnica/regole.md, 12).
 */
export type RulesNews = Extract<FromRules, { kind: 'frame' | 'snapshot' | 'skipping' | 'stopped' | 'checkFailed' }>
export type { GameCopy } from '../shared/envelopes'

/** Una partita aperta. Se ne apre una per volta: per un'altra si chiude questa e se ne collega una nuova. */
export interface RulesClient {
  /** Si chiama una volta, per prima. La partita si apre in pausa (PA-48). */
  open(game: GameToOpen): Promise<Opened>
  /** Un comando. La risposta torna anche in pausa (PA-44). */
  send(command: Command): Promise<Reply>
  /** Tiene aperta una pagina del tablet: `show` riceve la prima, poi ogni cambiamento; `null` se la cosa non c'è più. */
  watch<Page extends PageBase = PageBase>(page: PageRequest, show: (page: Page | null) => void): Watched
  /**
   * La copia da salvare. `page` è ciò che si salva con la partita ma non è della partita; `null` se il negozio non si è ancora visto, come in
   * una partita appena nata: riaprendola si guarda tutto il negozio.
   */
  save(page: PageState | null): Promise<GameCopy>
  /**
   * La stessa copia, ma va dritta a chi tiene l'altro capo di `to`: la pagina non la vede passare. È per quando si chiude: mentre il browser
   * chiede se uscire lei è ferma, e i processi no (docs/tecnica/salvataggi.md, 5).
   */
  saveTo(to: MessagePort, page: PageState | null): void
  /**
   * Quante volte la partita è cambiata da quando è aperta: cresce a ogni comando accettato, e finché il tempo va avanti. Se è lo stesso numero
   * di quando si è chiesta l'ultima copia, non c'è niente da salvare. Chi chiude la pagina lo deve sapere subito, senza chiederlo (SC-153).
   */
  changes(): number
  /** Se la pagina si sta guardando (PA-46). `connectRules` lo dice già da sé. */
  visible(on: boolean): void
  /** La vista ha perso un messaggio: arriva uno `snapshot`. */
  resync(): void
  /** Un blocco di tratti già letto torna indietro, da riempire di nuovo. */
  spare(segments: ArrayBuffer): void
  close(): void
}
/** Una pagina tenuta aperta. */
export interface Watched {
  /** Cambia la domanda, per esempio aggiungendo un collo al carrello: la risposta torna subito. */
  ask(page: PageRequest): void
  stop(): void
}

/** Il filo, visto dalla pagina. `give` sono i blocchi che passano di mano senza essere copiati. */
export interface Wire {
  post(message: ToRules, give: Transferable[]): void
  close(): void
}
/** Chi risponde in fondo al filo: il processo delle regole, o le regole finte. `broken`: non può più rispondere. */
export type OpenWire = (hear: (message: FromRules) => void, broken: (message: string) => void) => Wire

/** Le regole non ci sono più, perché si sono fermate o perché la partita è stata chiusa: chi aspettava una risposta riceve questo. */
export class RulesGone extends Error {
  override readonly name = 'RulesGone'
}

interface Waiting<Answer> { resolve(answer: Answer): void; reject(why: RulesGone): void }

/** Il lato della pagina, senza niente del browser: così si prova anche in Node. */
export function createClient(tell: (news: RulesNews) => void, openWire: OpenWire): RulesClient {
  const opening: Waiting<Opened>[] = []
  const replies = new Map<number, Waiting<Reply>>()
  const copies = new Map<number, Waiting<GameCopy>>()
  const watched = new Map<string, (page: PageBase | null) => void>()
  let last = 0
  let step = 0
  let changes = 0
  let gone: RulesGone | null = null

  function end(why: string): void {
    const error = new RulesGone(why)
    gone = error
    for (const waiting of [...opening, ...replies.values(), ...copies.values()]) waiting.reject(error)
    for (const list of [replies, copies, watched]) list.clear()
    opening.length = 0
  }

  /** La risposta a chi l'aspettava. Una risposta che nessuno aspettava è un difetto di chi sta in fondo al filo. */
  function answer<Answer>(waiting: Waiting<Answer> | undefined, value: Answer, what: string): void {
    if (!waiting) throw new Error(`regole: è arrivata una risposta che nessuno aspettava (${what})`)
    waiting.resolve(value)
  }

  function hear(message: FromRules): void {
    if (gone) return
    switch (message.kind) {
      case 'opened':
      case 'cannotOpen':
        return answer(opening.shift(), message, message.kind)
      case 'reply': {
        const waiting = replies.get(message.n)
        replies.delete(message.n)
        if (message.reply.ok) changes += 1
        return answer(waiting, message.reply, `comando ${message.n}`)
      }
      case 'saved': {
        const waiting = copies.get(message.n)
        copies.delete(message.n)
        return answer(waiting, { bytes: message.bytes, summary: message.summary }, `copia ${message.n}`)
      }
      case 'page':
        // chi ha appena chiuso la scheda può ricevere ancora una pagina: non serve più a nessuno
        return watched.get(message.key)?.(message.page)
      case 'stopped':
        end(`le regole si sono fermate: ${message.message}`)
        return tell(message)
      case 'frame':
        step = message.frame.step
        if (!message.frame.paused) changes += 1
        return tell(message)
      case 'snapshot':
        step = message.snapshot.step
        return tell(message)
      case 'skipping':
        changes += 1
        return tell(message)
      case 'checkFailed':
        return tell(message)
    }
  }

  const wire = openWire(hear, (message) => hear({ kind: 'stopped', code: 'process', step, message, moves: [] }))

  function post(message: ToRules, give: Transferable[] = []): void {
    if (!gone) wire.post(message, give)
  }
  /** Manda una domanda e aspetta la sua risposta. */
  function request<Answer>(wait: (waiting: Waiting<Answer>) => void, message: ToRules): Promise<Answer> {
    if (gone) return Promise.reject(gone)
    return new Promise<Answer>((resolve, reject) => {
      wait({ resolve, reject })
      post(message)
    })
  }

  return {
    open(game) {
      return request<Opened>((waiting) => opening.push(waiting), {
        kind: 'open',
        saved: 'saved' in game ? game.saved : null,
        start: 'start' in game ? game.start : null,
        ...('ready' in game ? { ready: game.ready } : {}),
      })
    },
    send(command) {
      const n = ++last
      return request<Reply>((waiting) => replies.set(n, waiting), { kind: 'command', n, command })
    },
    save(page) {
      const n = ++last
      return request<GameCopy>((waiting) => copies.set(n, waiting), { kind: 'save', n, page })
    },
    saveTo: (to, page) => post({ kind: 'saveTo', to, page }, [to]),
    watch<Page extends PageBase>(page: PageRequest, show: (page: Page | null) => void): Watched {
      const key = `${page.page}-${++last}`
      // il tipo della pagina lo sa chi la chiede: è quello che ha il suo nome in src/shared/pages/
      if (!gone) watched.set(key, show as (page: PageBase | null) => void)
      post({ kind: 'watch', key, page })
      return {
        ask: (next) => { if (watched.has(key)) post({ kind: 'watch', key, page: next }) },
        stop: () => { if (watched.delete(key)) post({ kind: 'unwatch', key }) },
      }
    },
    changes: () => changes,
    visible: (on) => post({ kind: 'visible', on }),
    resync: () => post({ kind: 'resync' }),
    spare: (segments) => post({ kind: 'spare', segments }, [segments]),
    close() {
      if (!gone) end('la partita è stata chiusa')
      wire.close()
    },
  }
}

/** Il filo verso un processo. Chi lo chiama scrive da sé `new Worker(new URL(…))`: solo così la costruzione trova il file. */
export function processWire(start: () => Worker): OpenWire {
  return (hear, broken) => {
    const worker = start()
    worker.onmessage = (event: MessageEvent<FromRules>) => hear(event.data)
    worker.onerror = (event) => broken(event.message || 'il processo delle regole non parte')
    worker.onmessageerror = () => broken('un messaggio delle regole non si legge')
    return { post: (message, give) => worker.postMessage(message, give), close: () => worker.terminate() }
  }
}
const rulesProcess = processWire(() => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'rules' }))

/**
 * Collega la pagina alle regole. `tell` riceve ciò che le regole dicono da sole. Senza `openWire` parte il processo vero; le
 * pagine di sviluppo possono dargli le regole finte, o il loro processo.
 */
export function connectRules(tell: (news: RulesNews) => void, openWire: OpenWire = rulesProcess): RulesClient {
  const client = createClient(tell, openWire)
  // PA-46: il tempo si ferma se si cambia scheda, se si riduce la finestra o se si passa a un'altra applicazione
  const look = (): void => client.visible(!document.hidden && document.hasFocus())
  document.addEventListener('visibilitychange', look)
  window.addEventListener('focus', look)
  window.addEventListener('blur', look)
  look()
  return {
    ...client,
    close() {
      document.removeEventListener('visibilitychange', look)
      window.removeEventListener('focus', look)
      window.removeEventListener('blur', look)
      client.close()
    },
  }
}
