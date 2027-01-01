// Le richieste al sito che riguardano le partite (docs/tecnica/salvataggi.md, 4). Una risposta è un sì, un no con il suo codice, o silenzio:
// la rete manca, il sito è spento, o sono passati sessanta secondi.
import {
  PLAYER_HEADER, REFUSAL_STATUS, SAVE_HEADER, type CopyRequest, type EraseRequest, type PlayAnswer, type PlayRequest, type SaveAnswer, type SiteRefusal, type SlotNumber,
  type SlotsAnswer, type Uuid,
} from '../shared/saves'
import { after } from './clock'
import type { Bytes } from './rows'

export type Reply<Answer> = Readonly<
  | { is: 'yes'; answer: Answer }
  | { is: 'no'; no: SiteRefusal; wait: number | null }     // wait: fra quanti secondi riprovare, se il sito lo dice
  | { is: 'silence' }
>
export interface SiteLink {
  list(stop: AbortSignal): Promise<Reply<SlotsAnswer>>
  /** La partita di uno slot, compressa, con il codice della copia. */
  game(slot: SlotNumber, stop: AbortSignal): Promise<Reply<{ readonly save: Uuid; readonly file: Bytes }>>
  picture(slot: SlotNumber, save: Uuid, stop: AbortSignal): Promise<Reply<Bytes>>
  put(slot: SlotNumber, envelope: Bytes): Promise<Reply<SaveAnswer>>
  copy(request: CopyRequest, stop: AbortSignal): Promise<Reply<SaveAnswer>>
  erase(slot: SlotNumber, request: EraseRequest, stop: AbortSignal): Promise<Reply<SaveAnswer>>
  /** «Qui si gioca», e «qui non si gioca più» (./presence.ts). */
  play(request: PlayRequest): Promise<Reply<PlayAnswer>>
  leave(window: Uuid): Promise<Reply<object>>
}

/** Quanto si aspetta una risposta, in millisecondi. Un segnale non pesa niente: se tarda tanto si è perso, e quello dopo aspetta il suo turno. */
const PATIENCE = 60_000, SIGNAL = 10_000

export function createSiteLink(player: string, send: typeof fetch, report: (error: unknown) => void): SiteLink {
  async function ask<Answer>(line: string, read: (response: Response) => Promise<Answer>, { stop, body, patience = PATIENCE }: { readonly stop?: AbortSignal; readonly body?: Bytes | object; readonly patience?: number }): Promise<Reply<Answer>> {
    const [method, address] = line.split(' '), envelope = body instanceof Uint8Array, late = new AbortController()
    const cancel = after(patience, () => late.abort(new Error(`${line}: il sito non ha risposto in ${patience / 1_000} secondi`)))
    try {
      const response = await send(address, {
        method,
        signal: stop ? AbortSignal.any([stop, late.signal]) : late.signal,
        headers: { [PLAYER_HEADER]: player, ...(body && { 'content-type': envelope ? 'application/octet-stream' : 'application/json' }) },
        body: envelope ? body : body && JSON.stringify(body),
      })
      if (response.ok) return { is: 'yes', answer: await read(response) }
      // se al posto del sito risponde Cloudflare, con una pagina sua, questo non è JSON
      const { error } = await response.json() as { readonly error: SiteRefusal }
      if (!(error.code in REFUSAL_STATUS)) throw new Error(`il sito ha detto di no con un codice sconosciuto: ${error.code}`)
      return { is: 'no', no: error, wait: Number(response.headers.get('retry-after')) || null }
    } catch (error) {
      // chi ha chiesto non aspetta più: non è un guasto
      if (!stop?.aborted) report(error)
      return { is: 'silence' }
    } finally { cancel() }
  }
  const json = async <Answer>(response: Response): Promise<Answer> => await response.json() as Answer
  const bytes = async (response: Response): Promise<Bytes> => new Uint8Array(await response.arrayBuffer())

  return {
    list: (stop) => ask('GET /api/saves', json<SlotsAnswer>, { stop }),
    game: (slot, stop) => ask(`GET /api/saves/${slot}`, async (response) => ({ save: response.headers.get(SAVE_HEADER) ?? '', file: await bytes(response) }), { stop }),
    picture: (slot, save, stop) => ask(`GET /api/saves/${slot}/picture?save=${save}`, bytes, { stop }),
    put: (slot, body) => ask(`PUT /api/saves/${slot}`, json<SaveAnswer>, { body }),
    copy: (body, stop) => ask('POST /api/saves/copy', json<SaveAnswer>, { stop, body }),
    erase: (slot, body, stop) => ask(`DELETE /api/saves/${slot}`, json<SaveAnswer>, { stop, body }),
    play: (body) => ask('POST /api/play', json<PlayAnswer>, { body, patience: SIGNAL }),
    leave: (window) => ask('DELETE /api/play', json<object>, { body: { window }, patience: SIGNAL }),
  }
}
