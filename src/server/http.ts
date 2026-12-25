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
    report(error, { request: `${request.method} ${new URL(request.url).pathname}`, ms: Math.round(performance.now() - start) })
    return no({ code: 'UNAVAILABLE' }, 5)
  }
}
const no = (error: SiteRefusal, retryAfter?: number): Response =>
  Response.json({ error }, { status: REFUSAL_STATUS[error.code], headers: retryAfter === undefined ? {} : { 'retry-after': String(retryAfter) } })

/** Ciò che cambia qualcosa parte solo dalle nostre pagine: l'indirizzo da cui parte una richiesta lo scrive il browser. */
export function assertOrigin(request: Request, origin: string): void {
  if (request.headers.get('origin') !== origin) throw new Refused({ code: 'FOREIGN_ORIGIN' })
}

/** Il corpo JSON di una richiesta, con i campi giusti e nessuno in più. Si legge a pezzi, e ci si ferma a `limit` byte. */
export async function readJson<T>(request: Request, shape: ZodType<T>, limit: number): Promise<T> {
  const reader = request.body?.getReader(), chunks: Uint8Array[] = []
  let length = 0
  for (let chunk = await reader?.read(); chunk?.value; chunk = await reader?.read()) {
    length += chunk.value.length
    if (length > limit) throw new Refused({ code: 'PAYLOAD_TOO_LARGE' })
    chunks.push(chunk.value)
  }
  try {
    return shape.parse(JSON.parse(Buffer.concat(chunks).toString('utf8')))
  } catch (cause) {
    throw Object.assign(new Refused({ code: 'INVALID_INPUT' }), { cause })
  }
}
