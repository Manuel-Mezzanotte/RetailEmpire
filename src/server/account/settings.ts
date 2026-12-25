// Il segreto, l'indirizzo e il nome dei cookie: arrivano dall'ambiente (.env.example), e se uno manca il sito lo dice subito.
export interface AccountSettings {
  readonly secret: string
  /** L'indirizzo a cui si apre il gioco: «https://…», senza barra in fondo. */
  readonly origin: string
  readonly https: boolean
  /** Con che cosa cominciano i nomi dei cookie. I cookie non distinguono le porte: ogni copia del progetto ha il suo. */
  readonly cookies: string
}

const LOCAL = ['localhost', '127.0.0.1', '[::1]']

export function readSettings({ BETTER_AUTH_SECRET: secret = '', BETTER_AUTH_URL: address = '', COOKIE_PREFIX: prefix = '' }: Readonly<Record<string, string | undefined>>): AccountSettings {
  if (secret.length < 32 || secret.startsWith('replace_')) throw new Error('BETTER_AUTH_SECRET manca o è troppo corto: npm run setup')
  if (!/^[a-z][a-z0-9-]*$/.test(prefix)) throw new Error('COOKIE_PREFIX manca o ha un carattere strano: npm run setup')
  const url = URL.parse(address), https = url?.protocol === 'https:'
  // senza HTTPS la password viaggerebbe in chiaro: si può solo su questo computer
  if (!url || `${url.origin}/` !== url.href || !(https || (url.protocol === 'http:' && LOCAL.includes(url.hostname)))) {
    throw new Error('BETTER_AUTH_URL dev’essere l’indirizzo del gioco, con https o su questo computer: npm run setup')
  }
  // un cookie che comincia così il browser lo accetta solo da questo sito: un altro dello stesso dominio non lo può imitare
  return { secret, origin: url.origin, https, cookies: https ? `__Host-${prefix}` : prefix }
}
