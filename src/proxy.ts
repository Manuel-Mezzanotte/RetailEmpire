import { NextResponse, type NextRequest } from 'next/server'
import { contentSecurityPolicy, createNonce } from '@/server/security-headers'

/**
 * La regola sui contenuti delle pagine, con un codice nuovo a ogni richiesta (com'è fatta: src/server/security-headers.ts).
 * Next legge il codice dall'intestazione della richiesta e lo mette sui suoi script; il browser legge la stessa regola
 * dalla risposta. Qui non si guarda né la sessione né un dato: l'accesso lo controlla ogni pagina e ogni API da sé.
 */
export function proxy(request: NextRequest) {
  const policy = contentSecurityPolicy(process.env.NODE_ENV === 'development', createNonce())
  const headers = new Headers(request.headers)
  // scritta sempre da capo: una regola mandata dal browser non arriva mai alla pagina
  headers.set('Content-Security-Policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', policy)
  return response
}

// Le API e i modelli hanno la loro regola chiusa (next.config.ts) e i file di Next non sono pagine: lì dentro c'è anche il
// file del processo delle regole, che così parte senza una regola sua. Tutto il resto riceve la regola, anche le pagine chieste in
// anticipo e gli indirizzi che non esistono: nessuna pagina esce senza. «api», «models» e «_next/image» valgono per
// intero: `/apix` è una pagina come le altre. L'elenco va scritto qui per esteso: Next lo legge senza eseguire il file.
export const config = {
  matcher: ['/((?!(?:api|models)(?:/|$)|_next/static/|_next/image$).*)'],
}
