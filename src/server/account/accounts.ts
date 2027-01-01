// Registrarsi, entrare, uscire, e chi è dentro: ciò che il sito fa con gli account (docs/tecnica/salvataggi.md, 4 e 7). Le partite di un
// account passano da `withPlayer`.
import { randomUUID } from 'node:crypto'
import { isAPIError } from 'better-auth/api'
import { z } from 'zod'
import { type Player, type RemoveAccountRequest, SIGN_IN_LIMITS, signUpProblems, type SignInRequest, type SignUpProblems, type SignUpRequest, tidyName } from '@/shared/account'
import { PLAYER_HEADER } from '@/shared/saves'
import type { Database } from '../db/create'
import { writable } from '../db/writable'
import { answer, assertOrigin, json, readJson, Refused } from '../http'
import { report } from '../report'
import { createAttempts, networkOf, type Who } from './attempts'
import { createAuth } from './auth'
import { createKnownBrowsers } from './known-browser'
import { createPasswords, type Passwords } from './passwords'
import type { AccountSettings } from './settings'

/** Quanti byte può pesare una richiesta di questo file: tre testi corti. */
const BODY = 4_096
/** Quanti accessi aperti tiene un account: oltre, si chiudono quelli usati meno di recente (salvataggi.md, 7). */
const SESSIONS = 20

const SIGN_UP = z.strictObject({ email: z.string(), username: z.string(), password: z.string() }) satisfies z.ZodType<SignUpRequest>
const SIGN_IN = z.strictObject({
  who: z.string().max(SIGN_IN_LIMITS.who), password: z.string().max(SIGN_IN_LIMITS.password),
}) satisfies z.ZodType<SignInRequest>
const REMOVE = z.strictObject({ password: z.string().max(SIGN_IN_LIMITS.password) }) satisfies z.ZodType<RemoveAccountRequest>

export type Accounts = ReturnType<typeof createAccounts>

interface Parts {
  readonly database: Database
  readonly settings: AccountSettings
  readonly passwords?: Passwords
  /** L'orologio, in millisecondi. */
  readonly now?: () => number
}

export function createAccounts({ database, settings, passwords = createPasswords(), now = Date.now }: Parts) {
  const auth = createAuth(database, settings, passwords)
  const knownBrowsers = createKnownBrowsers(settings)
  const attempts = createAttempts(now)

  /** Confronta la password e apre la sessione. Null se il nome o la password non sono giusti: quale dei due non si sa. */
  async function enter(request: Request, name: string, password: string): Promise<Response | null> {
    const { headers, response } = await openSession(request.headers, name, password)
    if (!response) return null
    const { id, name: username, email } = response.user
    await database.user.update({ where: { id }, data: { lastLoginAt: new Date(now()) } })
    const extra = await database.session.findMany({ where: { userId: id }, orderBy: { updatedAt: 'desc' }, skip: SESSIONS, select: { id: true } })
    await database.session.deleteMany({ where: { id: { in: extra.map((session) => session.id) } } })
    // il codice della sessione sta nel cookie, che la pagina non può leggere: nella risposta non c'è
    return json({ player: { id, username, email } satisfies Player }, [...headers.getSetCookie(), knownBrowsers.remember(id)])
  }
  async function openSession(headers: Headers, name: string, password: string) {
    try {
      return name.includes('@')
        ? await auth.api.signInEmail({ headers, returnHeaders: true, body: { email: name, password } })
        : await auth.api.signInUsername({ headers, returnHeaders: true, body: { username: name, password } })
    } catch (error) {
      if (isAPIError(error) && error.statusCode < 500) return { headers: new Headers(), response: null }
      throw error
    }
  }

  /** Una password provata: conta fra i tentativi (PA-08), e non più se era giusta o se il sito non ha saputo rispondere. */
  async function trying<Right>(who: Who, check: () => Promise<Right | null>): Promise<Right> {
    const attempt = attempts.begin(who)
    if ('wait' in attempt) throw new Refused({ code: 'TOO_MANY_REQUESTS' }, attempt.wait)
    let right: Right | null
    try {
      right = await check()
    } catch (error) {
      attempt.undo()
      throw error
    }
    if (right === null) throw new Refused({ code: 'WRONG_CREDENTIALS' })
    attempt.right()
    return right
  }
  const addressOf = (request: Request): string => networkOf(request.headers.get('cf-connecting-ip'))
  /** I cookie che tolgono l'accesso da questo browser, e lo dimenticano. */
  async function forgetting(request: Request): Promise<readonly string[]> {
    const { headers } = await auth.api.signOut({ headers: request.headers, returnHeaders: true })
    return [...headers.getSetCookie(), knownBrowsers.forget()]
  }

  async function taken(email: string, username: string): Promise<SignUpProblems> {
    const found = await database.user.findMany({ where: { OR: [{ email }, { username }] }, select: { email: true, username: true } })
    return {
      ...(found.some((user) => user.email === email) && { email: 'taken' }),
      ...(found.some((user) => user.username === username) && { username: 'taken' }),
    }
  }

  return {
    /** `POST /api/account` (PA-01…06): chi si registra è già dentro (PA-09). */
    signUp: (request: Request): Promise<Response> => answer(request, async () => {
      assertOrigin(request, settings.origin)
      const asked = await readJson(request, SIGN_UP, BODY)
      refuse(signUpProblems(asked))
      const id = randomUUID(), email = tidyName(asked.email), username = tidyName(asked.username)
      refuse(await taken(email, username))
      const password = await passwords.hash(asked.password)
      try {
        await database.user.create({
          data: { id, email, username, name: asked.username.trim(), accounts: { create: { providerId: 'credential', accountId: id, password } } },
        })
      } catch (error) {
        // due registrazioni insieme con lo stesso nome: il database ne accetta una, e l'altra legge che è già preso
        refuse(await taken(email, username))
        throw error
      }
      const entered = await enter(request, username, asked.password)
      if (!entered) throw new Error('un account appena creato non fa entrare')
      return entered
    }),

    /** `POST /api/session` (PA-07, PA-08) */
    signIn: (request: Request): Promise<Response> => answer(request, async () => {
      assertOrigin(request, settings.origin)
      const { who, password } = await readJson(request, SIGN_IN, BODY)
      const name = writable(tidyName(who)), known = knownBrowsers.read(request.headers.get('cookie'))
      // l'account si cerca solo per chi ha un cookie nostro: per tutti gli altri il sito fa lo stesso lavoro, che il nome esista o no
      const owner = known && await database.user.findFirst({ where: { id: known.account, OR: [{ email: name }, { username: name }] }, select: { id: true } })
      return trying(owner ? { knownBrowser: `${known.account} ${known.browser}` } : { name, address: addressOf(request) }, () => enter(request, name, password))
    }),

    /** `DELETE /api/session`: «Esci dall'account» (PA-09). Chi è già fuori riceve la stessa risposta. */
    signOut: (request: Request): Promise<Response> => answer(request, async () => {
      assertOrigin(request, settings.origin)
      const found = await auth.api.getSession({ headers: request.headers, query: { disableRefresh: true } })
      if (found) {
        assertPlayer(request, found.user.id)
        // la tolgo io dal database: la libreria, se non ci riesce, toglie solo il cookie e non lo dice a nessuno
        await database.session.deleteMany({ where: { id: found.session.id } })
      }
      return json({}, await forgetting(request))
    }),

    /**
     * `DELETE /api/account` (PA-11, PA-12): si riscrive la password, e account, accessi, partite e finestra spariscono insieme. È una modifica
     * sola: ciò che è suo lo toglie il database, a cascata. Un salvataggio che sta scrivendo si aspetta; quello dopo non trova più l'account.
     */
    remove: (request: Request): Promise<Response> => answer(request, async () => {
      assertOrigin(request, settings.origin)
      const found = await auth.api.getSession({ headers: request.headers, query: { disableRefresh: true } })
      if (!found) throw new Refused({ code: 'AUTH_REQUIRED' })
      const { id, name } = found.user
      assertPlayer(request, id)
      const { password } = await readJson(request, REMOVE, BODY), known = knownBrowsers.read(request.headers.get('cookie'))
      await trying(known?.account === id ? { knownBrowser: `${id} ${known.browser}` } : { name: tidyName(name), address: addressOf(request) }, async () => {
        const kept = await database.account.findFirstOrThrow({ where: { userId: id, providerId: 'credential' }, select: { password: true } })
        return await passwords.verify({ hash: kept.password ?? '', password }) ? true : null
      })
      await database.user.deleteMany({ where: { id } })
      return json({}, await forgetting(request))
    }),

    /**
     * Ogni altra richiesta di chi è dentro passa di qui: l'account viene dalla sessione, mai da ciò che scrive la pagina. Una richiesta
     * conta come «uso», e allunga l'accesso (PA-09). `nameless`: può mancare per quale account è aperta la pagina, perché un <img> non
     * manda intestazioni.
     */
    withPlayer: (request: Request, run: (player: Player) => Promise<Response> | Response, { nameless = false } = {}): Promise<Response> => answer(request, async () => {
      if (request.method !== 'GET') assertOrigin(request, settings.origin)
      const { headers, response: found } = await auth.api.getSession({ headers: request.headers, returnHeaders: true })
      if (!found) throw new Refused({ code: 'AUTH_REQUIRED' })
      if (!nameless || request.headers.has(PLAYER_HEADER)) assertPlayer(request, found.user.id)
      const response = await run({ id: found.user.id, username: found.user.name, email: found.user.email })
      for (const cookie of headers.getSetCookie()) response.headers.append('set-cookie', cookie)
      return response
    }),

    /** Chi è dentro, per una pagina mentre si prepara: lì un cookie non si può scrivere, e l'accesso non si allunga. */
    async playerIn(headers: Headers): Promise<Player | null | 'unreachable'> {
      try {
        const found = await auth.api.getSession({ headers, query: { disableRefresh: true } })
        return found && { id: found.user.id, username: found.user.name, email: found.user.email }
      } catch (error) {
        report(error, { request: 'GET /' })
        return 'unreachable'
      }
    },
  }
}

function refuse(problems: SignUpProblems): void {
  if (Object.keys(problems).length > 0) throw new Refused({ code: 'SIGN_UP_REFUSED', problems })
}

/** La pagina scrive per quale account è aperta. Se intanto nel browser ne è entrato un altro ci si ferma (salvataggi.md, 4). */
function assertPlayer(request: Request, account: string): void {
  const opened = request.headers.get(PLAYER_HEADER)
  if (opened !== account) throw new Refused({ code: opened === null ? 'INVALID_INPUT' : 'ACCOUNT_CHANGED' })
}
