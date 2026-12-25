// Ciò che chiede al sito chi non sta ancora giocando: registrarsi, entrare, uscire (docs/tecnica/salvataggi.md, 4). Quanto si aspetta, e che
// cosa si vede intanto, lo dice `useSite`: qui un no che la pagina si aspetta è una risposta, tutto il resto è un errore, come se il sito
// non avesse risposto.
import type { Player, SessionAnswer, SignInRequest, SignUpProblems, SignUpRequest } from '@/shared/account'
import { PLAYER_HEADER, type SiteRefusal } from '@/shared/saves'
import type { Request } from '../site'

type Reply<Answer> = { readonly answer: Answer; readonly no: null } | { readonly answer: null; readonly no: SiteRefusal; readonly seconds: number }

/** `line`: per esempio `POST /api/session`. `player`: per chi è aperta la pagina. */
async function send<Answer>(line: string, stop: AbortSignal, { body, player }: { readonly body?: object; readonly player?: Player }): Promise<Reply<Answer>> {
  const [method, address] = line.split(' ')
  const response = await fetch(address, {
    method, signal: stop, body: body && JSON.stringify(body),
    headers: { ...(body && { 'content-type': 'application/json' }), ...(player && { [PLAYER_HEADER]: player.id }) },
  })
  // se al posto del sito risponde Cloudflare, con una pagina sua, questo non è JSON
  const said = await response.json() as unknown
  if (response.ok) return { answer: said as Answer, no: null }
  return { answer: null, no: (said as { readonly error: SiteRefusal }).error, seconds: Number(response.headers.get('retry-after')) }
}
const unexpected = ({ code }: SiteRefusal): Error => new Error(`il sito ha detto di no: ${code}`)

/** `lost`: alla volta prima la risposta non è arrivata, e la registrazione può essere già riuscita. */
export const signUp = (asked: SignUpRequest, lost: boolean): Request<SessionAnswer | { readonly problems: SignUpProblems }> => async (stop) => {
  const { answer, no } = await send<SessionAnswer>('POST /api/account', stop, { body: asked })
  if (answer) return answer
  if (no.code !== 'SIGN_UP_REFUSED') throw unexpected(no)
  if (lost && no.problems.email === 'taken' && no.problems.username === 'taken') {
    // nome ed email sono presi, ma forse da lui: lo dice la sua password
    const mine = await send<SessionAnswer>('POST /api/session', stop, { body: { who: asked.username, password: asked.password } satisfies SignInRequest })
    if (mine.answer) return mine.answer
  }
  return { problems: no.problems }
}

/** Perché non si entra: nome, email o password sbagliati, oppure troppi tentativi, e fra quanti minuti si può riprovare (PA-08). */
export type Refused = 'wrong' | { readonly minutes: number }

export const signIn = (asked: SignInRequest): Request<SessionAnswer | { readonly refused: Refused }> => async (stop) => {
  const reply = await send<SessionAnswer>('POST /api/session', stop, { body: asked })
  if (reply.answer) return reply.answer
  if (reply.no.code === 'WRONG_CREDENTIALS') return { refused: 'wrong' }
  if (reply.no.code === 'TOO_MANY_REQUESTS') return { refused: { minutes: Math.ceil(reply.seconds / 60) } }
  throw unexpected(reply.no)
}

/** `another`: in un'altra scheda è entrato un altro account, e non è lui che sta uscendo. */
export const signOut = (player: Player): Request<'out' | 'another'> => async (stop) => {
  const { no } = await send('DELETE /api/session', stop, { player })
  if (!no) return 'out'
  if (no.code === 'ACCOUNT_CHANGED') return 'another'
  throw unexpected(no)
}

/** Se dentro c'è ancora lui. Chiederlo conta come «uso», e allunga l'accesso (PA-09). */
export const whoIsIn = (player: Player): Request<'me' | 'nobody' | 'another'> => async (stop) => {
  const { no } = await send('GET /api/session', stop, { player })
  if (!no) return 'me'
  if (no.code === 'AUTH_REQUIRED') return 'nobody'
  if (no.code === 'ACCOUNT_CHANGED') return 'another'
  throw unexpected(no)
}
