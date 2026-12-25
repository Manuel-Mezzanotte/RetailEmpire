'use client'

import { Button as BaseButton } from '@base-ui/react/button'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import { useId, type MouseEvent, type ReactNode } from 'react'
import { Icon } from './icon'

/** I toni di un pulsante (AS-28). `final`, l'arancio, è uno solo per schermata: quello che chiude il lavoro. */
const look = cva(
  'inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-lg border border-transparent text-center font-semibold transition-colors data-disabled:cursor-default data-disabled:border-transparent data-disabled:bg-muted data-disabled:text-muted-foreground',
  {
    variants: {
      tone: {
        main: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        final: 'bg-final text-final-foreground hover:bg-final-hover',
        quiet: 'border-input bg-secondary text-secondary-foreground hover:bg-accent',
      },
      // l'altezza è la minima: un testo più lungo va a capo, non si taglia (SC-183)
      size: { normal: 'min-h-9 px-4 py-1.5 text-base', large: 'min-h-11 px-6 py-2 text-lg' },
    },
  },
)

export interface ButtonProps {
  /** L'azione, con un verbo; se si paga, la cifra (SC-181). */
  readonly children: ReactNode
  readonly onClick?: () => void
  readonly tone?: 'main' | 'final' | 'quiet'
  readonly size?: 'normal' | 'large'
  readonly icon?: LucideIcon
  /** Perché non si può premere. È l'unico modo di spegnere un pulsante: così la ragione c'è sempre, scritta accanto (SC-10). */
  readonly why?: string | null
  /** Che cosa succede mentre si aspetta il sito, «Entro…»: il pulsante si spegne e lo dice lui (SC-12). */
  readonly doing?: string | null
  /** In un modulo: Invio in una casella vale come premerlo. */
  readonly submit?: boolean
  readonly className?: string
}

export function Button({ children, onClick, tone = 'main', size = 'normal', icon, why, doing, submit = false, className }: ButtonProps) {
  const reason = useId()
  return (
    // il pulsante resta lo stesso elemento anche quando compare il motivo: chi l'aveva scelto con Tab non lo perde
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 in-data-[slot=button-row]:contents">
      <BaseButton
        type={submit ? 'submit' : 'button'}
        disabled={!!why || !!doing}
        focusableWhenDisabled
        aria-describedby={why ? reason : undefined}
        className={cn(look({ tone, size }), className)}
        onClick={(event) => {
          leaveAfterClick(event)
          onClick?.()
        }}
      >
        {icon && <Icon of={icon} />}
        {doing ?? children}
      </BaseButton>
      {why && !doing && <span id={reason} className="text-sm text-muted-foreground in-data-[slot=button-row]:order-first in-data-[slot=button-row]:min-w-32 in-data-[slot=button-row]:flex-1">{why}</span>}
    </span>
  )
}

/**
 * I pulsanti in fondo a un riquadro, a destra. Il motivo di quello spento sta alla loro sinistra; se non c'è posto va sotto. In nessuno dei
 * due casi li sposta.
 */
export function ButtonRow({ children }: { readonly children: ReactNode }) {
  return <div data-slot="button-row" className="flex flex-wrap-reverse items-center justify-end gap-x-3 gap-y-2">{children}</div>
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
export function leaveAfterClick(event: MouseEvent<HTMLElement>): void {
  // un clic fatto con Invio ne conta zero
  if (event.detail > 0) event.currentTarget.blur()
}
