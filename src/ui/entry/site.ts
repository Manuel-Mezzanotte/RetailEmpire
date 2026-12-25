// Le richieste al sito di chi non sta ancora giocando: registrarsi, entrare, uscire (docs/tecnica/salvataggi.md, 4).
import type { Player, SessionAnswer, SignInRequest, SignUpRequest } from '@/shared/account'
import { PLAYER_HEADER, type SiteRefusal } from '@/shared/saves'
import { report } from '../report'

/** Quanto si aspetta il sito, in millisecondi veri (SC-12). */
const PATIENCE = 10_000

/** La risposta, oppure perché non c'è. */
export type Reply<Answer> = { readonly answer: Answer } | { readonly trouble: Trouble }
export interface Trouble {
  /** Il no del sito. Null se non ha risposto in tempo, o se al suo posto ha risposto qualcun altro. */
  readonly no: SiteRefusal | null
  /** Fra quanti secondi si può riprovare, se il sito lo dice. */
  readonly seconds: number
}

async function ask<Answer>(line: string, { body, player, patience = AbortSignal.timeout(PATIENCE) }: { body?: object; player?: Player; patience?: AbortSignal }): Promise<Reply<Answer>> {
  const [method, address] = line.split(' ')
  try {
    const response = await fetch(address, {
      method, signal: patience, body: body && JSON.stringify(body),
      headers: { ...(body && { 'content-type': 'application/json' }), ...(player && { [PLAYER_HEADER]: player.id }) },
    })
    const result = await response.json() as Answer | { readonly error: SiteRefusal }
    if (response.ok) return { answer: result as Answer }
    return { trouble: { no: (result as { readonly error?: SiteRefusal }).error ?? null, seconds: Number(response.headers.get('retry-after')) } }
  } catch (error) {
    // manca la rete, il tempo è finito, o ha risposto Cloudflare con una pagina sua
    report(error)
    return { trouble: { no: null, seconds: 0 } }
  }
}

/** `lost`: la risposta di prima si è persa per strada, e la registrazione può essere già riuscita. */
export async function signUp(asked: SignUpRequest, lost: boolean): Promise<Reply<SessionAnswer>> {
  const patience = AbortSignal.timeout(PATIENCE), reply = await ask<SessionAnswer>('POST /api/account', { body: asked, patience })
  if (!lost || !('trouble' in reply) || reply.trouble.no?.code !== 'SIGN_UP_REFUSED') return reply
  const { email, username } = reply.trouble.no.problems
  if (email !== 'taken' || username !== 'taken') return reply
  // nome ed email sono presi, ma forse da lui: la sua password lo dice
  const entered = await ask<SessionAnswer>('POST /api/session', { body: { who: asked.username, password: asked.password } satisfies SignInRequest, patience })
  return 'answer' in entered ? entered : reply
}

export const signIn = (body: SignInRequest): Promise<Reply<SessionAnswer>> => ask('POST /api/session', { body })
export const signOut = (player: Player): Promise<Reply<object>> => ask('DELETE /api/session', { player })
/** Chi è dentro. Chiederlo conta come «uso», e allunga l'accesso (PA-09). */
export const askWhoIsIn = (player: Player): Promise<Reply<SessionAnswer>> => ask('GET /api/session', { player })
