// Le intestazioni di sicurezza del sito, da AI Giants. Quelle comuni e la regola chiusa delle API le mette next.config.ts
// su ogni risposta; la regola sui contenuti delle pagine, che cambia a ogni richiesta, la mette src/proxy.ts. Questo file
// si importa direttamente, non dalla porta di src/server: da lì si accenderebbe anche il database (docs/TECNICA.md, 3).

/**
 * La regola sui contenuti delle pagine (Content-Security-Policy). Gli script partono solo con il codice della
 * richiesta (`nonce`), nuovo a ogni pagina: Next lo mette da sé sui suoi script. Così uno script finito nella pagina per
 * un errore, per esempio il nome di un negozio scritto apposta, non parte. `'strict-dynamic'`: valgono anche gli script
 * caricati da uno script che ha il codice, cioè i pezzi del gioco che Next carica quando servono.
 * Tutto il resto arriva solo dal sito stesso: nessun indirizzo esterno, perché il gioco non ne usa. I processi separati
 * sono file del sito (`worker-src 'self'`), le immagini possono anche essere costruite nella pagina (`blob:`, `data:`).
 * Gli stili restano `'unsafe-inline'`: i componenti usano l'attributo `style`, che un codice non copre, e uno stile non
 * esegue niente. In sviluppo Next ha bisogno di `eval` e di un WebSocket per ricaricare la pagina a ogni modifica.
 */
export function contentSecurityPolicy(development: boolean, nonce: string): string {
  // il codice finisce dentro la regola: un valore con spazi, apici o punti e virgola ne aggiungerebbe altre
  if (!/^[A-Za-z0-9+/]{16,}={0,2}$/.test(nonce)) throw new Error('Codice della pagina non valido')
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(development ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'blob:', 'data:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(development ? ['ws:'] : [])],
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'frame-src': ["'none'"],
    'frame-ancestors': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
  }
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ')
}

/** Un codice nuovo per ogni pagina: 16 byte a caso, in base64. */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
}

/** Le API e i modelli sono solo dati: niente di ciò che arriva da lì deve poter caricare o eseguire qualcosa. */
export const API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

interface Header {
  key: string
  value: string
}

export function securityHeaders(): Header[] {
  return [
    // il gioco non si può mettere dentro la pagina di un altro sito, per far premere pulsanti a chi non lo sa
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'same-origin' },
    { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
    // finché non si decide altro, il gioco non compare nei motori di ricerca
    { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  ]
}

/**
 * Le regole per `headers()` di next.config.ts: le intestazioni comuni ovunque, la regola chiusa su API e modelli. Quella
 * delle pagine, con il codice, la mette src/proxy.ts, che li salta: due regole sulla stessa risposta valgono insieme, e
 * quella chiusa delle API spegnerebbe la pagina.
 * La scena di carico, che c'è solo fra le pagine di sviluppo, chiede in più orologi precisi (docs/TECNICA.md, 12). Il
 * permesso serve anche ai file: un processo separato senza la stessa intestazione non partirebbe.
 */
export function headerRules({ devPages }: { devPages: boolean }): Array<{ source: string; headers: Header[] }> {
  const precise = [{ key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' }]
  return [
    { source: '/:path*', headers: securityHeaders() },
    ...['/api/:path*', '/models/:path*'].map((source) => ({ source, headers: [{ key: 'Content-Security-Policy', value: API_CONTENT_SECURITY_POLICY }] })),
    ...(devPages ? ['/dev/load-test', '/_next/static/:path*'].map((source) => ({ source, headers: precise })) : []),
  ]
}
