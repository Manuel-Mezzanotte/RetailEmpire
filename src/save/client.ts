// La porta del processo dei salvataggi, dalla parte della pagina: dei salvataggi la pagina usa solo questa. Le copie si fanno, si conservano
// e si spediscono là; qui si chiede, e si sente com'è andata (docs/tecnica/salvataggi.md, 5).
import type { SlotNumber, Uuid } from '../shared/saves'
import type { ByHand, Choice, Chosen, FreshCopy, FromSaves, Kept, Opening, Question, Questions, Room, SlotsView, ToSaves } from './messages'
import type { SavesProcess } from './process'
import { report } from './report'
import type { Bytes } from './rows'

export type { Asking, ByHand, Choice, FreshCopy, Kept, Opening, Room, SavesState, ShownCopy, SlotsView } from './messages'

/** Ciò che i salvataggi dicono da soli: gli slot, quando cambiano, e a che punto sono le copie della partita aperta. */
export type SavesNews = Extract<FromSaves, { kind: 'slots' | 'state' }>

/** I salvataggi di un account, in questa finestra. `stop` ferma ciò che aspetta il sito: da lì in poi non cambia più niente. */
export interface SavesClient {
  /** Rilegge i tre slot. Ciò che cambia dopo arriva da solo. Se il sito non risponde e qui non aspetta niente, dà errore. */
  look(stop?: AbortSignal): Promise<SlotsView>
  /** L'immagine di una copia; null se non c'è più. */
  picture(slot: SlotNumber, save: Uuid): Promise<Bytes | null>
  /** Fa posto nello slot 1 per una partita nuova. `game` è il codice della partita; `room` la risposta alla domanda, se si perde qualcosa. */
  begin(game: Uuid, room: Room | null, stop?: AbortSignal): Promise<Opening>
  /** Riapre la copia `save` di uno slot. */
  open(slot: SlotNumber, save: Uuid, room: Room | null, stop?: AbortSignal): Promise<Opening>
  /** Una copia della partita `play`: per lo slot 1, o fatta a mano. La risposta arriva quando la copia è al sicuro qui: il sito non si aspetta (SC-221). */
  copy(play: number, copy: FreshCopy, byHand?: ByHand): Promise<Kept>
  /**
   * Una copia per lo slot 1, quando la pagina si chiude: arriva da questo capo di un canale, e all'altro ci sono le regole. Mentre il browser
   * chiede se uscire la pagina è ferma, e i due processi no (docs/tecnica/salvataggi.md, 5).
   */
  copyFrom(play: number, from: MessagePort, picture: FreshCopy['picture']): Promise<Kept>
  /** La scelta fra una copia che non può partire e ciò che il sito ha al suo posto. */
  choose(save: Uuid, saw: Uuid | null, choice: Choice): Promise<Chosen>
  /** Quella partita non è più aperta. Le sue copie partono lo stesso. */
  leave(play: number): void
  /** «Esci» e «Riprova»: ciò che aspetta parte adesso. Risponde se il sito ha confermato tutto; `stop` smette di aspettare, e le copie partono lo stesso. */
  send(stop?: AbortSignal): Promise<boolean>
  close(): void
}

/** Il filo, visto dalla pagina. `give` sono i blocchi che passano di mano senza essere copiati. */
export interface SavesWire {
  post(message: ToSaves, give: Transferable[]): void
  close(): void
}
/** Chi risponde in fondo al filo. `broken`: non può più rispondere. */
export type OpenSaves = (hear: (message: FromSaves) => void, broken: (message: string) => void) => SavesWire

interface Waiting { resolve(reply: unknown): void; reject(why: Error): void }

/** Il lato della pagina, senza niente del browser: così si prova anche in Node. */
export function createSavesClient(player: string, tell: (news: SavesNews) => void, openWire: OpenSaves): SavesClient {
  const waiting = new Map<number, Waiting>()
  let last = 0, gone: Error | null = null

  function hear(message: FromSaves): void {
    if (gone) return
    if (message.kind === 'slots' || message.kind === 'state') return tell(message)
    const { n } = message, asked = waiting.get(n)
    waiting.delete(n)
    if (message.kind === 'failed') return asked?.reject(new Error(message.message))
    if (asked) return asked.resolve(message.reply)
    // chi aveva chiesto non c'è più, e una partita si è aperta lo stesso: non la sta giocando nessuno
    if (typeof message.reply === 'object' && message.reply && 'is' in message.reply && message.reply.is === 'ready') post({ kind: 'leave', play: message.reply.play })
  }
  function end(why: string): void {
    gone ??= new Error(why)
    for (const { reject } of waiting.values()) reject(gone)
    waiting.clear()
  }
  const wire = openWire(hear, (message) => {
    if (gone) return
    end(`i salvataggi si sono fermati: ${message}`)
    // da qui in poi non si salva più niente, e chi gioca lo deve sapere (PA-104)
    tell({ kind: 'state', state: { word: 'unsynced', savedAt: null, failing: true } })
  })
  function post(message: ToSaves, give: Transferable[] = []): void { if (!gone) wire.post(message, give) }

  function ask<Kind extends keyof Questions>(kind: Kind, question: Questions[Kind]['ask'], stop?: AbortSignal, give?: Transferable[]): Promise<Questions[Kind]['reply']> {
    if (gone) return Promise.reject(gone)
    stop?.throwIfAborted()
    const n = ++last
    return new Promise((resolve, reject) => {
      waiting.set(n, { resolve: resolve as (reply: unknown) => void, reject })
      stop?.addEventListener('abort', () => {
        if (!waiting.delete(n)) return
        post({ kind: 'forget', n })
        reject(stop.reason as Error)
      }, { once: true })
      post({ kind, n, ...question } as unknown as Question, give)
    })
  }

  post({ kind: 'start', player })
  return {
    look: (stop) => ask('look', {}, stop),
    picture: (slot, save) => ask('picture', { slot, save }),
    begin: (game, room, stop) => ask('begin', { game, room }, stop),
    open: (slot, save, room, stop) => ask('open', { slot, save, room }, stop),
    copy: (play, copy, byHand) => ask('copy', { play, copy, byHand: byHand ?? null }, undefined, [copy.bytes.buffer]),
    copyFrom: (play, from, picture) => ask('copyFrom', { play, from, picture }, undefined, [from]),
    choose: (save, saw, choice) => ask('choose', { save, saw, choice }),
    leave: (play) => post({ kind: 'leave', play }),
    send: (stop) => ask('send', {}, stop),
    close() {
      end('i salvataggi sono stati chiusi')
      wire.close()
    },
  }
}

/** Il filo verso il processo vero. */
const savesProcess: OpenSaves = (hear, broken) => {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'saves' })
  let asked = false
  worker.onmessage = (event: MessageEvent<FromSaves>) => hear(event.data)
  worker.onerror = (event) => broken(event.message || 'il processo dei salvataggi non parte')
  worker.onmessageerror = () => broken('un messaggio dei salvataggi non si legge')
  return {
    post(message, give) {
      worker.postMessage(message, give)
      // alla prima copia si chiede al browser di non buttare via ciò che scriviamo; può dire di no. Un processo separato non lo può chiedere
      if (message.kind === 'copy' && !asked) {
        asked = true
        navigator.storage.persist().catch(report)
      }
    },
    close: () => worker.terminate(),
  }
}

/** Lo stesso lavoro dentro la pagina: per le pagine di sviluppo, che gli danno la `fetch` del server finto. */
export const inPage = (send: typeof fetch): OpenSaves => (hear, broken) => {
  let work: Promise<SavesProcess> | null = null
  return {
    post(message) {
      if (message.kind === 'start') {
        work = import('./in-page').then(({ startInPage }) => startInPage(message.player, send, hear))
        work.catch((error: unknown) => {
          report(error)
          broken('il motore dei salvataggi non parte')
        })
      } else work?.then((ready) => ready.hear(message)).catch(report)
    },
    close() { work?.then((ready) => ready.end()).catch(report) },
  }
}

/** Collega la pagina ai salvataggi di un account. `tell` riceve ciò che dicono da soli. Senza `openWire` parte il processo vero. */
export const connectSaves = (player: string, tell: (news: SavesNews) => void, openWire: OpenSaves = savesProcess): SavesClient => createSavesClient(player, tell, openWire)
