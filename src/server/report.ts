// I registri del sito. Ci finiscono solo ora, richiesta, tipo di errore, durata e peso (docs/tecnica/salvataggi.md, 9). Mai il testo di
// un errore: quelli del database contengono dei dati.
interface About {
  /** Il metodo e l'indirizzo, senza ciò che segue il «?»: «POST /api/session». */
  readonly request: string
  readonly ms?: number
  readonly bytes?: number
}

/** Dove arrivano gli errori del sito: un posto solo (docs/TECNICA.md, 8). */
export function report(error: unknown, { request, ms, bytes }: About): void {
  console.error(JSON.stringify({ at: new Date().toISOString(), request, error: kindOf(error), ms, bytes }))
}

/** La parola con cui il database, la rete o una libreria chiamano un errore: `P1001`, `ECONNREFUSED`. Se non ce l'ha lui, quella della sua causa. */
function kindOf(error: unknown): string {
  for (let now = error; typeof now === 'object' && now !== null; now = Reflect.get(now, 'cause')) {
    const code: unknown = Reflect.get(now, 'code')
    // una parola come queste non può contenere niente di nessuno; un'altra cosa sì, e allora non si scrive
    if (typeof code === 'string' && /^[A-Z][A-Z0-9_]{2,39}$/.test(code)) return code
  }
  return 'UNKNOWN'
}
