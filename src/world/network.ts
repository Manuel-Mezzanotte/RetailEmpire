// Quanto si aspetta la rete (docs/progetto/8-schermate.md, SC-12 e SC-25). Finché arriva qualcosa si aspetta, anche se è lenta. Dopo dieci
// secondi in cui non arriva niente si smette, e chi gioca può riprovare.

/** In millisecondi. */
const SILENCE = 10_000

/** Chi sta aspettando qualcosa. La rete è una sola: se arriva un file, anche gli altri possono aspettare ancora. */
const waiting = new Set<AbortController>()
let silence: ReturnType<typeof setTimeout> | undefined

function heard(): void {
  clearTimeout(silence)
  if (waiting.size) silence = setTimeout(() => { for (const one of waiting) one.abort(new Error('dalla rete non arriva più niente')) }, SILENCE)
}

/** Chiede qualcosa alla rete. Con `signal` si ferma anche la domanda: una rimasta aperta terrebbe occupato il posto di chi riprova. */
export async function fromNetwork<Kind>(ask: (signal: AbortSignal) => Promise<Kind>): Promise<Kind> {
  const stop = new AbortController(), { signal } = stop
  waiting.add(stop)
  if (waiting.size === 1) heard()
  try {
    return await Promise.race([ask(signal), new Promise<never>((_, fail) => { signal.addEventListener('abort', () => fail(signal.reason as Error)) })])
  } finally {
    waiting.delete(stop)
    heard()
  }
}

/** Il contenuto di una risposta. Lo si legge un pezzo alla volta, per sentire che sta arrivando. */
export function bytesOf({ body }: Response): Promise<ArrayBuffer> {
  const listen = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform(piece, on) { heard(); on.enqueue(piece) } })
  return new Response(body?.pipeThrough(listen)).arrayBuffer()
}
