// Ciò che hanno in comune tutte le richieste del sito: come si legge un corpo, come si dice di no, che cosa si fa se qualcosa si rompe.
import type { ZodType } from 'zod'
import { REFUSAL_STATUS, type SiteRefusal } from '@/shared/saves'
import { report } from './report'

/** Un no previsto. La pagina ne riceve il codice (src/shared/saves.ts), e nei registri non finisce niente. */
export class Refused extends Error {
  /** `retryAfter`: fra quanti secondi si può riprovare. */
  constructor(readonly refusal: SiteRefusal, readonly retryAfter?: number) { super(refusal.code) }
}
/** Next mette pagine e API in pacchetti separati, ognuno con la sua copia di questa classe: `instanceof` ne vedrebbe una sola. */
const isRefused = (error: unknown): error is Refused => typeof error === 'object' && error !== null && 'refusal' in error

export function json(body: object, cookies: readonly string[] = []): Response {
  const response = Response.json(body)
  for (const cookie of cookies) response.headers.append('set-cookie', cookie)
  return response
}

/** Risponde a una richiesta. Ciò che si rompe diventa un codice, mai il testo dell'errore (docs/TECNICA.md, 8). */
export async function answer(request: Request, run: () => Promise<Response>): Promise<Response> {
  const response = await attempt(request, run)
  // una risposta è di chi l'ha chiesta: nessuno per strada se la tiene
  response.headers.set('cache-control', 'private, no-store')
  return response
}
async function attempt(request: Request, run: () => Promise<Response>): Promise<Response> {
  const start = performance.now()
  try {
    return await run()
  } catch (error) {
    if (isRefused(error)) return no(error.refusal, error.retryAfter)
    const line = lineOf(request)
    // il peso si scrive solo per le partite: quello di un accesso direbbe quanto è lunga la password
    const bytes = line.includes(' /api/saves/') ? Number(request.headers.get('content-length')) || undefined : undefined
    report(error, { request: line, ms: Math.round(performance.now() - start), bytes })
    return no({ code: 'UNAVAILABLE' }, 5)
  }
}
/** Una richiesta nei registri: il metodo e l'indirizzo, senza ciò che segue il «?». */
const lineOf = (request: Request): string => `${request.method} ${new URL(request.url).pathname}`
const no = (error: SiteRefusal, retryAfter?: number): Response =>
  Response.json({ error }, { status: REFUSAL_STATUS[error.code], headers: retryAfter === undefined ? {} : { 'retry-after': String(retryAfter) } })

/** Ciò che cambia qualcosa parte solo dalle nostre pagine: l'indirizzo da cui parte una richiesta lo scrive il browser. */
export function assertOrigin(request: Request, origin: string): void {
  if (request.headers.get('origin') !== origin) throw new Refused({ code: 'FOREIGN_ORIGIN' })
}

/**
 * Quanto si aspetta il corpo di una richiesta, in millisecondi: dopo un minuto smette di aspettare anche la pagina. *Perché:* un portatile che
 * si addormenta a metà di un invio terrebbe per minuti uno dei pochi posti per le richieste pesanti.
 */
const PATIENCE = 60_000

/** Il corpo di una richiesta. Si legge a pezzi, e ci si ferma a `limit` byte. */
export async function readBody(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = request.body?.getReader(), chunks: Uint8Array[] = []
  let length = 0, late = false
  const timer = setTimeout(() => {
    late = true
    reader?.cancel().catch((error: unknown) => report(error, { request: lineOf(request) }))
  }, PATIENCE)
  try {
    for (let chunk = await reader?.read(); chunk?.value; chunk = await reader?.read()) {
      length += chunk.value.length
      if (length > limit) throw new Refused({ code: 'PAYLOAD_TOO_LARGE' })
      chunks.push(chunk.value)
    }
  } finally { clearTimeout(timer) }
  if (late) throw new Refused({ code: 'BUSY' }, 5)
  const whole = new Uint8Array(length)
  let at = 0
  for (const chunk of chunks) {
    whole.set(chunk, at)
    at += chunk.length
  }
  return whole
}
/** Il corpo JSON di una richiesta, con i campi giusti e nessuno in più. */
export async function readJson<T>(request: Request, shape: ZodType<T>, limit: number): Promise<T> {
  return readAs(shape, await readBody(request, limit))
}
/** Un testo JSON con i campi giusti. Se non lo è si rifiuta, e il perché resta a noi. */
export function readAs<T>(shape: ZodType<T>, text: Uint8Array): T {
  try {
    return shape.parse(JSON.parse(Buffer.from(text).toString('utf8')))
  } catch (cause) {
    throw Object.assign(new Refused({ code: 'INVALID_INPUT' }), { cause })
  }
}
