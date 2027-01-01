// Il sito finto dietro una `fetch`: gli indirizzi e le risposte di docs/tecnica/salvataggi.md, 4 e 6, più i guasti che gli si chiedono.
// Chi parla con il sito riceve questa funzione al posto di quella del browser, e non si accorge di niente.
import {
  BadSave, type PlainRefusal, PLAYER_HEADER, readSave, REFUSAL_STATUS, SAVE_HEADER, SAVE_LIMITS, type SiteRefusal, type SlotNumber,
} from '../../shared/saves'
import { isCopy, isErase, isGame, isHeader, isLeave, isPlay, pictureType } from './checks'
import { Site } from './site'

/** Che cosa va storto. Senza `on` tocca tutte le richieste, senza `times` dura finché non lo si toglie. */
export interface Trouble {
  /** Le richieste che cominciano così: «PUT», «PUT /api/saves/1». */
  readonly on?: string
  readonly times?: number
  /** Quanti millisecondi ci mette la richiesta ad arrivare al sito, e quanti la risposta a tornare. */
  readonly there?: number
  readonly back?: number
  /** Si perde la richiesta, e il sito non la vede mai. Oppure la risposta: il sito ha già fatto tutto. Chi aspetta non riceve niente. */
  readonly lost?: 'request' | 'answer'
  /** Manca la rete: la `fetch` fallisce subito. */
  readonly offline?: true
  /** Il mini PC è spento: risponde Cloudflare, con un 502 e una pagina HTML al posto del JSON. */
  readonly down?: true
  /** Il sito dice di no senza guardare la richiesta. */
  readonly refuse?: PlainRefusal
}

export interface FakeServer {
  readonly fetch: typeof globalThis.fetch
  /** Ciò che il sito sa e fa, senza passare dalla rete. */
  readonly site: Site
  /** L'account entrato in questo browser; null se è uscito. Se non è quello della pagina, il sito risponde `ACCOUNT_CHANGED`. */
  player: string | null
  /** I secondi scritti in `Retry-After`. */
  retryAfter: number
  /** Chiede un guasto: se ce n'è più di uno, vince l'ultimo. Restituisce la funzione che lo toglie. */
  trouble(what: Trouble): () => void
}

type Bytes = Uint8Array<ArrayBuffer>
const SLOT_ADDRESS = /^\/api\/saves\/([123])(\/picture)?$/
/** La costruzione da mettere online si ferma se trova questa parola nei file finali. */
const HEADERS = { 'x-made-by': 'STAND_IN fake site', 'cache-control': 'private, no-store' }

export function createFakeServer(player: string | null = 'marta'): FakeServer {
  const site = new Site()
  const troubles: { readonly what: Trouble; left: number }[] = []

  const server: FakeServer = {
    site, player, retryAfter: 2,
    async fetch(input, init) {
      // un indirizzo senza il sito davanti, come lo scrive la pagina, vale anche in Node
      const request = new Request(input instanceof Request ? input : new URL(input, 'http://stand-in.test'), init)
      const { method, url } = request
      // si ascolta il segnale di chi chiede, non `request.signal`: in Node quello smette di sentire appena si libera un po' di memoria
      const signal = init?.signal ?? (input instanceof Request ? input.signal : null)
      signal?.throwIfAborted()
      const trouble = nextTrouble(`${method} ${new URL(url).pathname}`)
      if (trouble.offline) throw new TypeError('Failed to fetch')
      return unlessAborted(signal, travel(request, trouble))
    },
    trouble(what) {
      const added = { what, left: what.times ?? Infinity }
      troubles.unshift(added)
      return () => { if (troubles.includes(added)) troubles.splice(troubles.indexOf(added), 1) }
    },
  }

  function nextTrouble(line: string): Trouble {
    const found = troubles.find(({ what }) => line.startsWith(what.on ?? ''))
    if (found && --found.left === 0) troubles.splice(troubles.indexOf(found), 1)
    return found?.what ?? {}
  }
  /** Il viaggio va avanti anche se chi aspettava si è stancato: così una richiesta vecchia arriva dopo una nuova. */
  async function travel(request: Request, { there, back, lost, down, refuse }: Trouble): Promise<Response> {
    const body = new Uint8Array(await request.arrayBuffer())
    await pause(there)
    if (lost === 'request') return never()
    const response = down ? cloudflare() : refuse ? no({ code: refuse }) : answer(request, body)
    await pause(back)
    return lost === 'answer' ? never() : response
  }

  function json(result: object): Response {
    return 'code' in result ? no(result as SiteRefusal) : Response.json(result, { headers: HEADERS })
  }
  function no(error: SiteRefusal): Response {
    const status = REFUSAL_STATUS[error.code], headers = new Headers(HEADERS)
    if (status === 429 || status === 503) headers.set('retry-after', String(server.retryAfter))
    return Response.json({ error }, { status, headers })
  }
  const file = (bytes: Bytes, headers: Record<string, string>): Response => new Response(bytes, { headers: { ...HEADERS, ...headers } })

  function answer(request: Request, body: Bytes): Response {
    const { pathname, searchParams } = new URL(request.url), [, digit, picture] = SLOT_ADDRESS.exec(pathname) ?? []
    const opened = request.headers.get(PLAYER_HEADER)
    if (server.player === null) return no({ code: 'AUTH_REQUIRED' })
    if (opened !== null && opened !== server.player) return no({ code: 'ACCOUNT_CHANGED' })
    // un <img> non può mandare intestazioni
    if (opened === null && !picture) return no({ code: 'INVALID_INPUT' })
    try {
      switch (digit ? `${request.method} N${picture ?? ''}` : `${request.method} ${pathname}`) {
        case 'GET /api/saves': return json(site.list())
        case 'GET N': return giveGame(Number(digit) as SlotNumber)
        case 'GET N/picture': return givePicture(Number(digit) as SlotNumber, searchParams.get('save'))
        case 'PUT N': return take(Number(digit) as SlotNumber, body)
        case 'DELETE N': return json(site.erase(Number(digit) as SlotNumber, read(body, isErase)))
        case 'POST /api/saves/copy': return json(site.copy(read(body, isCopy)))
        case 'POST /api/play': return json(site.play(read(body, isPlay)))
        case 'DELETE /api/play':
          site.leave(read(body, isLeave).window)
          return json({})
        default: return no({ code: 'NOT_FOUND' })
      }
    } catch (error) {
      if (error instanceof BadSave || error instanceof SyntaxError) return no({ code: 'INVALID_INPUT' })
      throw error
    }
  }

  function giveGame(number: SlotNumber): Response {
    const copy = site.copyIn(number)
    return copy ? file(copy.file, { 'content-type': 'application/octet-stream', [SAVE_HEADER]: copy.shown.save }) : no({ code: 'NOT_FOUND' })
  }
  function givePicture(number: SlotNumber, save: string | null): Response {
    const copy = site.copyIn(number), type = copy?.picture && pictureType(copy.picture)
    return copy?.picture && type && copy.shown.save === save ? file(copy.picture, { 'content-type': type }) : no({ code: 'NOT_FOUND' })
  }
  function take(number: SlotNumber, body: Bytes): Response {
    if (body.length > SAVE_LIMITS.header + SAVE_LIMITS.picture + SAVE_LIMITS.file) return no({ code: 'PAYLOAD_TOO_LARGE' })
    const { header, picture, file } = readSave(body)
    if ((picture?.length ?? 0) > SAVE_LIMITS.picture || file.length > SAVE_LIMITS.file) return no({ code: 'PAYLOAD_TOO_LARGE' })
    if (!isHeader(header) || !isGame(file) || (picture && !pictureType(picture))) return no({ code: 'INVALID_INPUT' })
    return json(site.put(number, header, picture, file))
  }
  return server
}

/** Il corpo JSON di una richiesta, con i campi giusti e nessuno in più. */
function read<T>(body: Bytes, right: (value: unknown) => value is T): T {
  const value: unknown = JSON.parse(new TextDecoder().decode(body))
  if (!right(value)) throw new SyntaxError('campi sbagliati')
  return value
}
const cloudflare = (): Response => new Response('<!doctype html><title>502: Bad gateway</title>', { status: 502, headers: { 'content-type': 'text/html' } })
const never = (): Promise<never> => new Promise(() => {})
const pause = (time = 0): Promise<void> => (time > 0 ? new Promise((done) => setTimeout(done, time)) : Promise.resolve())
/** Come la `fetch` vera: chi si stanca di aspettare riceve subito il motivo per cui ha smesso. */
function unlessAborted<T>(signal: AbortSignal | null, work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    signal?.addEventListener('abort', () => reject(signal.reason as Error), { once: true })
    work.then(resolve, reject)
  })
}
