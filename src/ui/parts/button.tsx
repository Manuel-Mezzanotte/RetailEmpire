'use client'

import { Button as BaseButton } from '@base-ui/react/button'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import { useId, type MouseEvent, type ReactNode } from 'react'
import { Icon } from './icon'

/** I toni di un pulsante (AS-28). `final`, l'arancio, è uno solo per schermata: quello che chiude il lavoro. */
const look = cva(
  'inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-lg border border-transparent text-center font-semibold transition-colors data-disabled:cursor-default data-disabled:border-transparent data-disabled:bg-muted data-disabled:text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary-hover',
  {
    variants: {
      tone: {
        main: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        final: 'bg-final text-final-foreground hover:bg-final-hover',
        quiet: 'border-input bg-secondary text-secondary-foreground hover:bg-accent',
      },
      // l'altezza è la minima: un testo più lungo va a capo, non si taglia (SC-183)
      size: { small: 'min-h-8 px-3 py-1 text-base', normal: 'min-h-9 px-4 py-1.5 text-base', large: 'min-h-11 px-6 py-2 text-lg' },
    },
  },
)

interface ButtonLook {
  /** L'azione, con un verbo; se si paga, la cifra (SC-181). */
  readonly children: ReactNode
  readonly onClick?: () => void
  readonly tone?: 'main' | 'final' | 'quiet'
  readonly size?: 'small' | 'normal' | 'large'
  readonly icon?: LucideIcon
  /** Che cosa succede mentre si aspetta il sito, «Entro…»: il pulsante si spegne e lo dice lui (SC-12). */
  readonly doing?: string | null
  /** In un modulo: Invio in una casella vale come premerlo. */
  readonly submit?: boolean
  /** Come si chiama per chi legge ad alta voce, se le parole da sole non bastano: «+1» di che cosa? */
  readonly label?: string
  /** Un pulsante che resta premuto finché vale. */
  readonly pressed?: boolean
  readonly className?: string
}

/** Il pulsante senza il suo motivo. Lo usa solo chi il motivo lo scrive altrove: `Button`, che è lì sotto, e la fila di `Choices`. */
export function BareButton({ children, onClick, tone = 'main', size = 'normal', icon, doing, submit = false, label, pressed, className, off, reason }: ButtonLook & { readonly off: boolean; readonly reason?: string }) {
  return (
    <BaseButton
      type={submit ? 'submit' : 'button'}
      disabled={off || !!doing}
      // spento resta al suo posto anche per chi usa la tastiera, che così ne sente il motivo
      focusableWhenDisabled
      aria-label={label}
      aria-pressed={pressed}
      aria-describedby={reason}
      className={cn(look({ tone, size }), className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick?.()
      }}
    >
      {icon && <Icon of={icon} />}
      {doing ?? children}
    </BaseButton>
  )
}

export interface ButtonProps extends ButtonLook {
  /** Perché non si può premere. È l'unico modo di spegnere un pulsante: così la ragione c'è sempre, scritta accanto (SC-10). */
  readonly why?: string | null
  /** Il motivo sta sopra e non accanto: un pulsante in fondo a un riquadro resta dov'è anche quando si spegne. */
  readonly whyAbove?: boolean
}

export function Button({ why, whyAbove = false, ...button }: ButtonProps) {
  const id = useId(), told = !!why && !button.doing
  return (
    <span className={cn('inline-flex', whyAbove ? 'flex-col-reverse items-end gap-2' : 'flex-wrap items-center gap-x-3 gap-y-1')}>
      <BareButton {...button} off={!!why} reason={told ? id : undefined} />
      {told && <span id={id} className="text-sm text-muted-foreground">{why}</span>}
    </span>
  )
}

interface IconButtonProps {
  readonly icon: LucideIcon
  /** Il nome: si legge fermando il mouse, e lo dice chi legge ad alta voce. */
  readonly label: string
  readonly onClick: () => void
  readonly className?: string
}

/** Un pulsante con la sola icona. Ce ne sono pochi, quelli di AS-138: per tutti gli altri accanto c'è il nome. */
export function IconButton({ icon, label, onClick, className }: IconButtonProps) {
  return (
    <BaseButton
      aria-label={label}
      title={label}
      className={cn('grid size-9 cursor-pointer place-items-center rounded-lg text-inherit transition-colors hover:bg-accent', className)}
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
