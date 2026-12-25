'use client'

import { useId, type ReactNode } from 'react'
import { onButton } from '../keys'
import { BareButton } from './button'

/** Una delle risposte in fondo a un riquadro: che cosa c'è scritto sul pulsante, e che cosa fa. */
export interface Choice {
  readonly text: string
  readonly onClick: () => void
  /** Perché non si può premere (SC-10). */
  readonly why?: string | null
  /** Che cosa succede mentre si aspetta il sito (SC-12). */
  readonly doing?: string | null
  /** È il pulsante che chiude il lavoro, «Crea partita»: arancio, uno solo per schermata (AS-28). */
  readonly final?: boolean
}

interface ChoicesProps {
  /** Il pulsante principale, a destra: quello che preme Invio. */
  readonly main?: Choice
  readonly other?: Choice
  /** Ciò che si legge alla loro sinistra, come «Nome e simbolo poi non si cambiano.» Se il principale è spento, lì c'è il motivo. */
  readonly note?: ReactNode
}

/**
 * I pulsanti in fondo a un riquadro. Il testo sta alla loro sinistra e, se non c'è posto, sotto: così quando compare un motivo non si
 * sposta nessuno dei due, nemmeno mentre si sta per premerli.
 */
export function Choices({ main, other, note }: ChoicesProps) {
  const id = useId(), why = main?.doing ? null : main?.why, said = why ?? note
  if (!main && !other) return null
  return (
    <div className="flex flex-wrap-reverse items-center justify-end gap-x-4 gap-y-2">
      {said && <div id={id} className="min-w-40 flex-1 text-sm text-muted-foreground">{said}</div>}
      <div className="flex flex-wrap justify-end gap-3">
        {/* mentre si aspetta il sito non si torna più indietro: che cosa succede lo dice il pulsante accanto */}
        {other && <BareButton tone="quiet" off={!!other.why || !!main?.doing} doing={other.doing} onClick={other.onClick}>{other.text}</BareButton>}
        {main && <BareButton tone={main.final ? 'final' : 'main'} off={!!why} reason={why ? id : undefined} doing={main.doing} onClick={main.onClick}>{main.text}</BareButton>}
      </div>
    </div>
  )
}

/** Invio preme il pulsante scelto con Tab, e a quello ci pensa il browser; se non ce n'è uno, il principale (SC-165). Dice se l'ha usato. */
export function enterPresses(event: KeyboardEvent, main: Choice | undefined): boolean {
  if (event.key !== 'Enter' || !main || onButton(event)) return false
  // Invio tenuto premuto sul pulsante di prima non risponde anche a questa domanda
  if (!event.repeat && !main.why && !main.doing) main.onClick()
  return true
}
