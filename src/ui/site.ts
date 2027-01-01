'use client'

// Chiedere qualcosa al sito: registrarsi, entrare, caricare, eliminare, conservare una partita (SC-12). Si aspetta al massimo dieci secondi
// veri; poi il pulsante torna com'era, e ciò che era scritto resta. Le pagine della partita non passano di qui: quelle si aprono subito.
import { useEffect, useState } from 'react'
import { report } from './report'

/** Quanto si aspetta una risposta, in millesimi di secondo veri (SC-12). */
export const PATIENCE = 10_000

/** Una richiesta. `stop` la ferma: va data a `fetch`. */
export type Request<Answer> = (stop: AbortSignal) => Promise<Answer>

/** La risposta, se arriva in tempo; se no un errore, anche quando la richiesta non dà retta a `stop`. */
export async function inTime<Answer>(request: Request<Answer>, stop: AbortController): Promise<Answer> {
  const timer = setTimeout(() => stop.abort(new Error(`il sito non ha risposto in ${PATIENCE / 1_000} secondi`)), PATIENCE)
  try {
    return await Promise.race([
      request(stop.signal),
      new Promise<never>((_, reject) => stop.signal.addEventListener('abort', () => reject(stop.signal.reason as Error), { once: true })),
    ])
  } finally {
    clearTimeout(timer)
  }
}

/** `still`: non si aspetta niente; `silent`: l'ultima volta non ha risposto. */
type State = 'still' | 'waiting' | 'silent'

/** Una richiesta alla volta, senza React: `show` dice a che punto è. */
export function createAsker(show: (state: State) => void) {
  let asking: AbortController | null = null
  return {
    ask<Answer>(request: Request<Answer>, answered: (answer: Answer) => void): void {
      if (asking) return
      const mine = asking = new AbortController()
      show('waiting')
      const ended = (next: 'still' | 'silent'): boolean => {
        if (asking !== mine) return false
        asking = null
        show(next)
        return true
      }
      inTime(request, mine).then(
        (answer) => { if (ended('still')) answered(answer) },
        (error: unknown) => { if (ended('silent')) report(error) },
      ).catch(report)
    },
    /** La pagina si chiude: la richiesta si ferma, e non si dice più niente a nessuno. */
    end(): void {
      const mine = asking
      asking = null
      mine?.abort()
    },
  }
}

export interface Site {
  /** Si aspetta: il pulsante premuto dice che cosa succede, `doing={site.waiting ? 'Entro…' : null}`. */
  readonly waiting: boolean
  /** L'ultima volta non ha risposto: sopra il pulsante si legge perché, in un `Problem` (SC-211). Se ne va appena si riprova. */
  readonly silent: boolean
  /** Chiede, e dà la risposta a `answered`. Ce n'è una alla volta: finché si aspetta, chiedere ancora non fa niente. Se intanto la pagina si chiude non arriva più niente. */
  readonly ask: <Answer>(request: Request<Answer>, answered: (answer: Answer) => void) => void
}

export function useSite(): Site {
  const [state, setState] = useState<State>('still'), [{ ask, end }] = useState(() => createAsker(setState))
  useEffect(() => end, [end])
  return { waiting: state === 'waiting', silent: state === 'silent', ask }
}
