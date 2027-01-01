// Il sito vero, con il suo database, dietro una `fetch` come quella del browser: gli si fanno le stesse domande che si fanno a quello
// finto, e ci può parlare anche src/save. Il nome dell'indirizzo lo legge qui come farebbe Next con le rotte di src/app/api/saves.
import type { Database } from '../../src/server/db/create'
import { createSaves, type Saves } from '../../src/server/saves/saves'
import type { SaveHeader } from '../../src/shared/saves'
import { packSave } from '../../src/shared/saves'
import type { SlotSummary } from '../../src/shared/slots'
import { withDatabase } from '../setup/database'
import { somebody } from './somebody'
import { siteWith, Visitor } from './visitor'

export type Bytes = Uint8Array<ArrayBuffer>
export const code = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const GAME = code(900), WINDOW = code(800)
export const VIA_ROMA: SlotSummary = { shop: 'Via Roma', symbol: 3, main: 24, second: 26, now: 48_420_000, balance: 3_012_000, level: 4, format: 1, build: 'a1b2c3d' }
export const PICTURE = Uint8Array.of(0xff, 0xd8, 0xff, 1, 2), FILE = Uint8Array.of(0x1f, 0x8b, 5, 6, 7)

type Header = Partial<Omit<SaveHeader, 'picture' | 'file'>>
/** Una busta con il codice `save`: la prima di una partita, se non si dice altro. */
export const envelope = (save: number, header: Header = {}, picture: Bytes | null = PICTURE, file: Bytes = FILE): Bytes =>
  packSave({ save: code(save), after: null, base: null, kept: null, game: GAME, window: WINDOW, name: null, summary: VIA_ROMA, ...header }, picture, file)

export interface RealSite {
  readonly db: Database
  /** L'orologio, che si sposta a mano; e il disco, che si riempie a mano. */
  readonly clock: { now: number }
  readonly disk: { full: boolean }
  readonly saves: Saves
  /** Uno che si è appena registrato, nel suo browser. */
  newcomer(): Promise<Visitor>
  /** La `fetch` di quel browser: ci mette i cookie, e da dove parte. */
  fetchOf(visitor: Visitor): typeof fetch
}

export async function withSite(name: string, run: (site: RealSite) => Promise<void>): Promise<void> {
  await withDatabase(name, async (db) => {
    const { accounts, clock } = siteWith(db), disk = { full: false }, now = () => clock.now
    const saves = createSaves({ database: db, accounts, now, build: 'a1b2c3d', diskFull: () => disk.full })
    await run({
      db, clock, disk, saves,
      async newcomer() {
        const visitor = new Visitor(accounts)
        await visitor.signUp(somebody())
        return visitor
      },
      fetchOf: (visitor) => async (input, init) => {
        const request = new Request(new URL(input instanceof Request ? input.url : input, visitor.origin), init), { headers, method } = request
        if (visitor.cookies.size > 0) headers.set('cookie', visitor.cookieHeader())
        if (method !== 'GET' && !headers.has('origin')) headers.set('origin', visitor.origin)
        return route(saves, request)
      },
    })
  })
}
function route(saves: Saves, request: Request): Promise<Response> {
  const [, , what, slot, picture] = new URL(request.url).pathname.split('/')
  if (what === 'play') return request.method === 'POST' ? saves.play(request) : saves.stopPlaying(request)
  switch (`${request.method} ${slot === undefined || slot === 'copy' ? slot ?? '' : `N/${picture ?? ''}`}`) {
    case 'GET ': return saves.list(request)
    case 'POST copy': return saves.copy(request)
    case 'GET N/': return saves.game(request, slot)
    case 'PUT N/': return saves.put(request, slot)
    case 'DELETE N/': return saves.erase(request, slot)
    case 'GET N/picture': return saves.picture(request, slot)
    default: throw new Error(`${request.method} ${request.url}: un indirizzo che non c’è`)
  }
}

/** Una risposta, com'è arrivata: il numero, e il JSON. */
export interface Answer {
  readonly status: number
  readonly body: unknown
}
export const ok = (body: object): Answer => ({ status: 200, body })
export const no = (status: number, error: object): Answer => ({ status, body: { error } })
/** Ciò che si spedisce: una busta com'è, il resto come JSON. */
export const sent = (body?: object): BodyInit | undefined => body && (body instanceof Uint8Array ? (body as Bytes) : JSON.stringify(body))
/** Fa una domanda come la fa la pagina di chi è dentro. */
export async function ask(send: typeof fetch, player: string, line: string, body?: object, extra: Readonly<Record<string, string>> = {}): Promise<Answer> {
  const [method, address] = line.split(' '), answer = await send(address, { method, headers: { 'x-player': player, ...extra }, body: sent(body) })
  return { status: answer.status, body: await answer.json() }
}
