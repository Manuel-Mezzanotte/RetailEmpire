'use client'

import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { leaveAfterClick } from './button'
import { Icon } from './icon'

interface BarButtonProps {
  readonly children: ReactNode
  readonly onClick: () => void
  readonly icon?: LucideIcon
  /** Il tasto che fa la stessa cosa: «R». */
  readonly byKey?: string
  /** Un pulsante che resta acceso, come «Muri» e «Griglia». */
  readonly on?: boolean
  readonly className?: string
}

const KEY = 'rounded-md px-1.5 font-sans text-sm leading-6'

/** Un pulsante sul vetro scuro (AS-27): chiaro e quieto, perché la cosa più colorata è il negozio. Acceso diventa bianco. */
export function BarButton({ children, onClick, icon, byKey, on, className }: BarButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn('group/button flex min-h-9 cursor-pointer select-none items-center gap-2 rounded-xl px-3 text-left font-semibold transition-colors hover:bg-white/15 aria-pressed:bg-white aria-pressed:text-foreground', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      {icon && <Icon of={icon} />}
      {byKey && <kbd className={cn(KEY, 'bg-white/20 group-aria-pressed/button:bg-foreground/15')}>{byKey}</kbd>}
      {children}
    </button>
  )
}

/** Un tasto che vale finché si tiene premuto: si legge come gli altri, e si accende quando è giù, ma non si clicca. */
export function HeldKey({ byKey, isDown, children }: { readonly byKey: string; readonly isDown: boolean; readonly children: string }) {
  return (
    <p className={cn('flex min-h-9 items-center gap-2 rounded-xl px-3 font-semibold transition-colors', isDown && 'bg-white text-foreground')}>
      <kbd className={cn(KEY, isDown ? 'bg-foreground/15' : 'bg-white/20')}>{byKey}</kbd>{children}
    </p>
  )
}
