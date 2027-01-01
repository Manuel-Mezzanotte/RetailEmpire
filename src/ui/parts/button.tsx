'use client'

import { Button as BaseButton } from '@base-ui/react/button'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import { useId, type MouseEvent, type ReactNode } from 'react'
import { Icon } from './icon'

/**
 * Come si vede un pulsante (STILE-E.md). `main` è quello blu, uno solo per finestra; `quiet` è una tessera bianca, e lo sono tutti gli
 * altri; `danger` è ciò che fa perdere qualcosa: piccolo, con la scritta rossa, in fondo a destra. `final` è il nome di prima di `main`.
 */
const look = cva('press inline-flex items-center justify-center gap-2 text-center', {
  variants: {
    tone: { main: 'main gap-2.75', final: 'main gap-2.75', quiet: '', danger: '[--color-foreground:var(--color-loss)]' },
    // l'altezza è la minima: un testo più lungo va a capo, non si taglia (SC-183)
    size: { small: '', normal: '', large: '' },
  },
  compoundVariants: [
    // il bianco sul blu si legge solo da 20 in su
    { tone: ['main', 'final'], size: 'small', className: 'min-h-11.5 rounded-2xl px-4.5 py-1 text-xl leading-tight [--thick:6px]' },
    { tone: ['main', 'final'], size: 'normal', className: 'min-h-13.5 rounded-[18px] px-6 py-1.5 text-xl leading-tight' },
    { tone: ['main', 'final'], size: 'large', className: 'min-h-15 rounded-[18px] px-6 py-1.5 text-[22px] leading-tight' },
    { tone: ['quiet', 'danger'], size: 'small', className: 'min-h-9.5 rounded-[13px] px-3.75 py-1 text-base leading-tight [--thick:5px]' },
    { tone: 'quiet', size: 'normal', className: 'min-h-10.5 rounded-[14px] px-4 py-1 text-base leading-tight low:min-h-9.5' },
    { tone: 'danger', size: 'normal', className: 'min-h-9.5 rounded-[13px] px-3.75 py-1 text-base leading-tight' },
    { tone: ['quiet', 'danger'], size: 'large', className: 'min-h-13.5 rounded-[18px] px-5 py-1.5 text-lg leading-tight' },
  ],
})

interface ButtonLook {
  /** L'azione, con un verbo; se si paga, la cifra (SC-181). */
  readonly children: ReactNode
  readonly onClick?: () => void
  /** Senza, è una tessera bianca: il blu si chiede, perché ce n'è uno solo. */
  readonly tone?: 'main' | 'quiet' | 'danger' | 'final'
  readonly size?: 'small' | 'normal' | 'large'
  readonly icon?: LucideIcon
  /** Un lavoro che si fa di persona ha la foto del proprietario al posto dell'icona (STILE-E.md): il testo allora comincia a sinistra. */
  readonly photo?: ReactNode
  /** Che cosa succede mentre si aspetta il sito, «Entro…»: il pulsante si spegne e lo dice lui (SC-12). */
  readonly doing?: string | null
  /** In un modulo: Invio in una casella vale come premerlo. */
  readonly submit?: boolean
  /** Come si chiama per chi legge ad alta voce, se le parole da sole non bastano: «+» di che cosa? */
  readonly label?: string
  /** Un pulsante che resta premuto finché vale. */
  readonly pressed?: boolean
  readonly className?: string
}

/** Il pulsante senza il suo motivo. Lo usa solo chi il motivo lo scrive altrove: `Button`, che è lì sotto, e la fila di `Choices`. */
export function BareButton({ children, onClick, tone = 'quiet', size = 'normal', icon, photo, doing, submit = false, label, pressed, className, off, reason }: ButtonLook & { readonly off: boolean; readonly reason?: string }) {
  return (
    <BaseButton
      type={submit ? 'submit' : 'button'}
      disabled={off || !!doing}
      // spento resta al suo posto anche per chi usa la tastiera, che così ne sente il motivo
      focusableWhenDisabled
      aria-label={label}
      aria-pressed={pressed}
      aria-describedby={reason}
      className={cn(look({ tone, size }), photo && 'justify-start gap-4.5 pl-1.75 text-left', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick?.()
      }}
    >
      {photo && <span data-picture className="picture h-11.5 w-16 shrink-0 bg-picture-you">{photo}</span>}
      {icon && !photo && <Icon of={icon} size={tone === 'main' || tone === 'final' ? 24 : 19} />}
      {doing ?? children}
    </BaseButton>
  )
}

export interface ButtonProps extends ButtonLook {
  /** Perché non si può premere. È l'unico modo di spegnere un pulsante: così la ragione c'è sempre, scritta accanto (SC-10). */
  readonly why?: string | null
  /** Il motivo sta sopra e non accanto: un pulsante in fondo a un riquadro resta dov'è anche quando si spegne. */
  readonly whyAbove?: boolean
  /** Largo quanto la finestra, come il principale di una finestrella: il motivo gli sta sotto, in mezzo. */
  readonly wide?: boolean
}

export function Button({ why, whyAbove = false, wide = false, className, ...button }: ButtonProps) {
  const id = useId(), told = !!why && !button.doing
  return (
    <span className={cn('inline-flex', wide ? ['w-full items-stretch gap-2.5', whyAbove ? 'flex-col-reverse' : 'flex-col'] : whyAbove ? 'flex-col-reverse items-end gap-2' : 'flex-wrap items-center gap-x-3 gap-y-1')}>
      <BareButton {...button} className={className} off={!!why} reason={told ? id : undefined} />
      {told && <span id={id} className={cn('text-base leading-tight text-muted-foreground', wide && 'text-center text-balance')}>{why}</span>}
    </span>
  )
}

interface IconButtonProps {
  readonly icon: LucideIcon
  /** Il nome: si legge fermando il mouse, e lo dice chi legge ad alta voce. */
  readonly label: string
  readonly onClick: () => void
  /** Resta giallo finché vale, come la pausa mentre il gioco è fermo. */
  readonly chosen?: boolean
  readonly className?: string
}

/** Un pulsante con la sola icona: una tessera di 44 × 42. Ce ne sono pochi, quelli di AS-138: per tutti gli altri accanto c'è il nome. */
export function IconButton({ icon, label, onClick, chosen, className }: IconButtonProps) {
  return (
    <BaseButton
      aria-label={label}
      title={label}
      data-chosen={chosen || undefined}
      className={cn('press grid h-10.5 w-11 shrink-0 place-items-center rounded-[13px] low:h-9.5', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      <Icon of={icon} />
    </BaseButton>
  )
}

/** Dopo un clic nessun pulsante resta scelto: Spazio è sempre la pausa (SC-167). Chi usa la tastiera invece riparte da lì. */
export function leaveAfterClick({ detail, currentTarget }: MouseEvent<HTMLElement>): void {
  // un clic fatto con Invio ne conta zero
  if (detail === 0) return
  currentTarget.blur()
  // in un avviso a tutto schermo la tastiera resta sua: altrimenti Tab arriverebbe alla pagina che sta sotto
  currentTarget.closest<HTMLElement>('[role=alertdialog]')?.focus({ preventScroll: true })
}

/** Di un doppio clic vale solo il primo. Serve dove una cosa ne prende il posto a un'altra sotto il puntatore: il secondo premerebbe ciò che è appena comparso. */
export function onlyFirst(event: MouseEvent): void {
  if (event.detail > 1) event.stopPropagation()
}
