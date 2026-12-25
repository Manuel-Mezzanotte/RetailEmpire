// Il browser in cui un account è già entrato (PA-08). Ha un conto degli errori tutto suo: altrimenti chi conosce un nome utente può
// chiudere fuori il suo proprietario, sbagliando apposta ogni quarto d'ora. Lo dice un cookie firmato, che da solo non fa entrare.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { parseCookies } from 'better-auth/cookies'
import type { AccountSettings } from './settings'

export interface KnownBrowser {
  readonly account: string
  readonly browser: string
}
/** Il massimo che un browser concede. */
const SECONDS = 400 * 86_400

export function createKnownBrowsers({ secret, https, cookies }: AccountSettings) {
  const name = `${cookies}.browser`
  const sign = (text: string): string => createHmac('sha256', secret).update(`browser ${text}`).digest('base64url')
  const cookie = (value: string, seconds: number): string =>
    `${name}=${value}; Max-Age=${seconds}; Path=/; HttpOnly; SameSite=Lax${https ? '; Secure' : ''}`
  return {
    /** Chi è entrato da questo browser, se il cookie c'è e la firma è la nostra. */
    read(header: string | null): KnownBrowser | null {
      const [account = '', browser = '', signature = ''] = parseCookies(header ?? '').get(name)?.split('.') ?? []
      const right = Buffer.from(sign(`${account}.${browser}`)), given = Buffer.from(signature)
      return given.length === right.length && timingSafeEqual(given, right) ? { account, browser } : null
    },
    /** Il cookie da dare a chi è appena entrato: uno solo per browser, dell'ultimo account. */
    remember(account: string): string {
      const text = `${account}.${randomBytes(16).toString('base64url')}`
      return cookie(`${text}.${sign(text)}`, SECONDS)
    },
    forget: (): string => cookie('', 0),
  }
}
