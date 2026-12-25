// better-auth con email, nome utente e password, come in AI Giants (docs/tecnica/salvataggi.md, 7). Tiene le sessioni e i loro cookie e
// confronta la password. Gli account li crea ./accounts.ts, e dal browser i suoi indirizzi non si raggiungono.
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { betterAuth } from 'better-auth/minimal'
import { username } from 'better-auth/plugins/username'
import { SIGN_IN_LIMITS, tidyName } from '@/shared/account'
import type { Database } from '../db/create'
import type { Passwords } from './passwords'
import type { AccountSettings } from './settings'

const HOUR = 3_600
/** PA-09: trenta giorni dall'ultimo uso. */
const SESSION = 30 * 24 * HOUR

export type Auth = ReturnType<typeof createAuth>

export function createAuth(database: Database, { secret, origin, https, cookies }: AccountSettings, passwords: Passwords) {
  return betterAuth({
    secret,
    baseURL: origin,
    database: prismaAdapter(database, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      // quella vera la controlla `signUpProblems`: la libreria conta un'emoji per due
      maxPasswordLength: SIGN_IN_LIMITS.password,
      password: { hash: passwords.hash, verify: passwords.verify },
    },
    session: {
      expiresIn: SESSION,
      // si allunga al massimo una volta all'ora: scriverlo a ogni richiesta non serve
      updateAge: HOUR,
      // ogni richiesta rilegge la sessione dal database: chi esce è fuori subito
      cookieCache: { enabled: false },
    },
    databaseHooks: {
      // il nome del browser lo scrive chi chiama, lungo quanto vuole: se ne tengono 256 caratteri (salvataggi.md, 9)
      session: { create: { before: async (session) => ({ data: { ...session, userAgent: session.userAgent?.slice(0, 256) } }) } },
    },
    plugins: [
      // il controllo è il nostro: quello della libreria rifiuta il trattino (PA-02)
      username({ displayUsername: false, minUsernameLength: 3, maxUsernameLength: 20, usernameValidator: () => true, usernameNormalization: tidyName }),
    ],
    advanced: {
      cookiePrefix: cookies,
      // il prefisso c'è già: la libreria aggiungerebbe `__Secure-`, che protegge di meno
      useSecureCookies: false,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', path: '/', secure: https },
      // l'indirizzo di rete non si conserva mai (salvataggi.md, 9)
      ipAddress: { disableIpTracking: true },
    },
    // i tentativi li conta ./attempts.ts
    rateLimit: { enabled: false },
    // la libreria stamperebbe errori interi, con dentro nomi ed email: qui li lancia, e di loro si scrive solo il tipo (../report.ts)
    onAPIError: { throw: true },
    logger: { disabled: true },
  })
}
