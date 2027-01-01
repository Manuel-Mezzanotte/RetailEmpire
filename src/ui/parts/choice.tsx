'use client'

import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { onButton } from '../keys'
import { BareButton } from './button'

/** Una delle risposte in fondo a un riquadro: che cosa c'è scritto sul pulsante, e che cosa fa. */
export interface Choice {
  readonly text: string
  readonly onClick: () => void
  readonly icon?: LucideIcon
  /** Perché non si può premere (SC-10). */
  readonly why?: string | null
  /** Che cosa succede mentre si aspetta il sito (SC-12). */
  readonly doing?: string | null
  /** Il nome di prima: adesso il principale è sempre blu. */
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
  /** Larghi quanto la finestra, come in una finestrella: «Annulla» 130, il resto è del principale. */
  readonly wide?: boolean
}

/**
 * I pulsanti in fondo a un riquadro: «Annulla» bianco, e il principale blu. Quando il principale è spento il motivo sta sotto di lui: il
 * riquadro cresce verso il basso, e nessuno dei due si sposta mentre si sta per premerlo. La frase, se accanto non c'è posto, va in fondo.
 */
export function Choices({ main, other, note, wide = false }: ChoicesProps) {
  const id = useId(), why = main?.doing ? null : main?.why
  if (!main && !other) return null
  return (
    <div className="flex flex-wrap-reverse items-end justify-end gap-x-4 gap-y-2">
      {note && <div className="flex min-h-9 min-w-40 flex-1 items-center text-base text-muted-foreground">{note}</div>}
      <div className={cn('flex flex-col items-end gap-3 pb-1.5', wide && 'w-full')}>
        <div className={cn('flex justify-end gap-2.5', wide ? 'w-full' : 'flex-wrap')}>
          {/* mentre uno dei due aspetta il sito si spegne anche l'altro: che cosa succede lo dice quello che si è premuto */}
          {other && <BareButton size="large" off={!!main?.doing} icon={other.icon} doing={other.doing} onClick={other.onClick} className={cn('min-w-32.5', wide && main && 'shrink-0 px-3', wide && !main && 'flex-1')}>{other.text}</BareButton>}
          {main && <BareButton tone="main" off={!!why || !!other?.doing} reason={why ? id : undefined} icon={main.icon} doing={main.doing} onClick={main.onClick} className={cn('min-w-40', wide && 'min-w-0 flex-1 px-3')}>{main.text}</BareButton>}
        </div>
        {why && <p id={id} className="max-w-80 text-right text-base leading-tight text-balance text-muted-foreground">{why}</p>}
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
