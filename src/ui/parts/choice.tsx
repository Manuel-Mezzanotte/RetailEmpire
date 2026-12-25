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
/** Quella accanto, come «Annulla»: si può sempre dare, quindi non ha un motivo. */
export type OtherChoice = Omit<Choice, 'why' | 'final'>

interface ChoicesProps {
  /** Il pulsante principale, a destra: quello che preme Invio. */
  readonly main?: Choice
  readonly other?: OtherChoice
  /** La frase che si legge alla loro sinistra, come «Nome, simbolo e avatar poi non si cambiano.» (SC-189). */
  readonly note?: ReactNode
}

/**
 * I pulsanti in fondo a un riquadro, a destra. Quando il principale è spento il motivo sta sotto di lui, allineato al suo bordo: il
 * riquadro cresce verso il basso, e nessuno dei due si sposta mentre si sta per premerlo. La frase, se accanto non c'è posto, va in fondo.
 */
export function Choices({ main, other, note }: ChoicesProps) {
  const id = useId(), why = main?.doing ? null : main?.why
  if (!main && !other) return null
  return (
    <div className="flex flex-wrap-reverse items-end justify-end gap-x-4 gap-y-2">
      {note && <div className="flex min-h-9 min-w-40 flex-1 items-center text-sm text-muted-foreground">{note}</div>}
      <div className="flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end gap-3">
          {/* mentre uno dei due aspetta il sito si spegne anche l'altro: che cosa succede lo dice quello che si è premuto */}
          {other && <BareButton tone="quiet" off={!!main?.doing} doing={other.doing} onClick={other.onClick}>{other.text}</BareButton>}
          {main && <BareButton tone={main.final ? 'final' : 'main'} off={!!why || !!other?.doing} reason={why ? id : undefined} doing={main.doing} onClick={main.onClick}>{main.text}</BareButton>}
        </div>
        {why && <p id={id} className="max-w-80 text-right text-sm text-balance text-muted-foreground">{why}</p>}
      </div>
    </div>
  )
}

/** Invio preme il pulsante scelto con Tab, e a quello ci pensa il browser; se non ce n'è uno, il principale (SC-165). Dice se l'ha usato. */
export function enterPresses(event: KeyboardEvent, main: Choice | undefined, other?: OtherChoice): boolean {
  if (event.key !== 'Enter' || !main || onButton(event)) return false
  // Invio tenuto premuto sul pulsante di prima non risponde anche a questa domanda
  if (!event.repeat && !main.why && !main.doing && !other?.doing) main.onClick()
  return true
}
