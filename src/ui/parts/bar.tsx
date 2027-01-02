'use client'

import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Icon } from './icon'
import { TileButton } from './tile'
import { WaitingCount, type Waiting } from './waiting'

interface BarButtonProps {
  readonly children: ReactNode
  readonly onClick: () => void
  readonly icon?: LucideIcon
  /** Il tasto che fa la stessa cosa: «R». */
  readonly byKey?: string
  /** Un pulsante che resta acceso, come «Muri» e «Griglia». */
  readonly on?: boolean
  readonly waiting?: Waiting
  readonly className?: string
}

const KEY = 'rounded-md bg-current/12 px-1.5 font-sans text-base leading-6'

/** Un pulsante sopra il negozio (AS-27): una tessera bianca, bassa. Acceso è giallo e abbassato, come tutto ciò che è scelto. */
export function BarButton({ children, onClick, icon, byKey, on, waiting, className }: BarButtonProps) {
  return (
    <TileButton onClick={onClick} chosen={on} title={waiting?.words} className={cn('flex min-h-9.5 items-center gap-2 rounded-[13px] px-3.25 [--thick:5px]', className)}>
      {icon && <Icon of={icon} />}
      {byKey && <kbd className={KEY}>{byKey}</kbd>}
      <span>{children}</span>
      {waiting && <WaitingCount of={waiting} />}
    </TileButton>
  )
}

/** Un tasto che vale finché si tiene premuto: si legge come gli altri, e si accende quando è giù, ma non si clicca. */
export function HeldKey({ byKey, isDown, children }: { readonly byKey: string; readonly isDown: boolean; readonly children: string }) {
  return (
    <p className={cn('flex min-h-9.5 items-center gap-2 rounded-[13px] px-3.25 font-semibold', isDown && 'chosen')}>
      <kbd className={KEY}>{byKey}</kbd>{children}
    </p>
  )
}
