/**
 * Per Docker, per l'aggiornamento sul mini PC e per la dashboard: risponde se il sito è acceso. È l'unico indirizzo che
 * non controlla la sessione: per questo non tocca il database, non legge la richiesta e non dice niente di nessuno.
 */
export function healthResponse(): Response {
  return Response.json({ status: 'ok' }, { headers: { 'cache-control': 'no-store' } })
}
