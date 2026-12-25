// Un browser finto che parla con gli account del sito, senza accendere il sito: tiene i suoi cookie, e manda le richieste come le manda
// la pagina. Gli account hanno un nome che comincia per `prova-` e una password a caso, che non si scrive da nessuna parte.
import { randomBytes } from 'node:crypto'
import { type Accounts, createAccounts } from '../../src/server/account/accounts'
import type { Passwords } from '../../src/server/account/passwords'
import { type AccountSettings, readSettings } from '../../src/server/account/settings'
import type { Database } from '../../src/server/db/create'
import type { Player } from '../../src/shared/account'

export const settings = (address = 'http://localhost:3999'): AccountSettings =>
  readSettings({ BETTER_AUTH_SECRET: 'segreto-delle-prove-che-non-vale-niente', BETTER_AUTH_URL: address, COOKIE_PREFIX: 'prova' })

/** Le password calcolate in un istante, per le prove che ne usano tante. Conta quante volte si è fatto il lavoro. */
export function quickPasswords(): Passwords & { work: number } {
  return {
    work: 0,
    async hash(password) { this.work++; return Buffer.from(password).toString('hex') },
    async verify({ hash, password }) { this.work++; return hash === Buffer.from(password).toString('hex') },
  }
}
/** Il sito degli account, con un orologio che si sposta a mano. */
export function siteWith(database: Database, passwords: Passwords = quickPasswords(), address?: string) {
  const clock = { now: Date.UTC(2026, 11, 25, 14) }
  // la libreria chiama le due funzioni da sole, senza il loro oggetto
  const bound: Passwords = { hash: (password) => passwords.hash(password), verify: (what) => passwords.verify(what) }
  return { clock, accounts: createAccounts({ database, settings: settings(address), passwords: bound, now: () => clock.now }) }
}

export interface Person {
  readonly email: string
  readonly username: string
  readonly password: string
}
export function somebody(): Person {
  const username = `prova-${randomBytes(4).toString('hex')}`
  return { username, email: `${username}@example.com`, password: randomBytes(12).toString('base64url') }
}

type Line = 'POST /api/account' | 'GET /api/session' | 'POST /api/session' | 'DELETE /api/session'
export interface Answer {
  readonly status: number
  readonly body: unknown
  readonly headers: Headers
}

export class Visitor {
  readonly cookies = new Map<string, string>()
  player: Player | null = null
  constructor(readonly accounts: Accounts, readonly address = '192.0.2.1', readonly origin = 'http://localhost:3999') {}

  async send(line: Line, body?: unknown, extra: Readonly<Record<string, string | null>> = {}): Promise<Answer> {
    const [method, path] = line.split(' ')
    const headers = new Headers({ 'cf-connecting-ip': this.address, 'user-agent': 'browser di prova' })
    // il browser scrive da dove parte ogni richiesta che cambia qualcosa
    if (method !== 'GET') headers.set('origin', this.origin)
    if (this.player) headers.set('x-player', this.player.id)
    if (this.cookies.size > 0) headers.set('cookie', this.cookieHeader())
    for (const [name, value] of Object.entries(extra)) if (value === null) headers.delete(name); else headers.set(name, value)
    const request = new Request(this.origin + path, { method, headers, body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body) })
    const response = await this.handler(line)(request)
    for (const cookie of response.headers.getSetCookie()) this.keep(cookie)
    return { status: response.status, body: await response.json(), headers: response.headers }
  }
  async signUp(person: Person): Promise<Answer> { return this.enter(await this.send('POST /api/account', person)) }
  async signIn(who: string, password: string): Promise<Answer> { return this.enter(await this.send('POST /api/session', { who, password })) }

  cookieHeader(): string { return [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') }

  private enter(answer: Answer): Answer {
    if (answer.status === 200) this.player = (answer.body as { player: Player }).player
    return answer
  }
  private keep(cookie: string): void {
    const [pair, ...attributes] = cookie.split('; '), [name, value] = pair.split('=')
    if (attributes.includes('Max-Age=0')) this.cookies.delete(name)
    else this.cookies.set(name, value)
  }
  private handler(line: Line): (request: Request) => Promise<Response> {
    const { signUp, signIn, signOut, withPlayer } = this.accounts
    switch (line) {
      case 'POST /api/account': return signUp
      case 'POST /api/session': return signIn
      case 'DELETE /api/session': return signOut
      case 'GET /api/session': return (request) => withPlayer(request, (player) => Response.json({ player }))
    }
  }
}
