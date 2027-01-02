'use client'

import { cn } from 'cn'
import { Minus, Plus, Trash2, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { TileButton } from './tile'

/** Colonne, altezza dei due pulsanti, spessore, numero. Sono le misure delle tavole, dalla tessera più stretta alla scheda grande. */
const SIZES = {
  small: { row: 'grid-cols-[38px_1fr_38px]', key: 'h-8.5 rounded-[11px] [--thick:4px]', icon: 18, number: 'text-[22px]' },
  // due nella stessa riga, ognuno con il suo nome accanto: il minimo e il massimo di una scorta
  limit: { row: 'grid-cols-[46px_58px_46px] gap-1.25 low:grid-cols-[36px_42px_36px] low:gap-1', key: 'h-10.5 rounded-[13px] [--thick:5px] short:h-9.5 low:h-8.5', icon: 20, number: 'text-[26px]' },
  normal: { row: 'grid-cols-[42px_1fr_42px]', key: 'h-9 rounded-[13px] [--thick:4px]', icon: 20, number: 'text-[22px]' },
  large: { row: 'grid-cols-[50px_1fr_50px]', key: 'h-10.5 rounded-[13px] [--thick:5px]', icon: 20, number: 'text-[30px]' },
  huge: { row: 'grid-cols-[62px_1fr_62px] low:grid-cols-[50px_1fr_50px]', key: 'h-13 rounded-[13px] [--thick:5px] low:h-9.5', icon: 22, number: 'text-[38px] low:text-[26px]' },
} as const
export type StepperSize = keyof typeof SIZES

/** Uno dei due pulsanti: come si chiama per chi legge ad alta voce («Un collo in meno: Penne»), che cosa fa, perché è spento. */
interface Step {
  readonly label: string
  readonly onClick: () => void
  readonly why?: string | null
}

interface StepperProps {
  readonly less: Step & { readonly icon?: LucideIcon }
  readonly more: Step
  /** Ciò che sta in mezzo: un numero, un'etichetta del prezzo, un'ora. */
  readonly children: ReactNode
  readonly size?: StepperSize
  readonly className?: string
}

/** «−, qualcosa, +» (SC-188): i due pulsanti valgono subito. In mezzo per un prezzo sta un'etichetta gialla, per una fascia un'ora. */
export function Stepper({ less, more, children, size = 'normal', className }: StepperProps) {
  const { row, key, icon } = SIZES[size]
  return (
    <div className={cn('grid items-center text-center', row, className)}>
      <StepKey {...less} icon={less.icon ?? Minus} size={icon} className={key} />
      {children}
      <StepKey {...more} icon={Plus} size={icon} className={key} />
    </div>
  )
}

function StepKey({ icon: Shape, size, label, onClick, why, className }: Step & { readonly icon: LucideIcon; readonly size: number; readonly className: string }) {
  return (
    <TileButton label={label} title={label} why={why} onClick={onClick} className={cn('grid place-items-center', className)}>
      <Shape size={size} strokeWidth={Shape === Trash2 ? 2.4 : 3} aria-hidden />
    </TileButton>
  )
}

interface QuantityProps extends Omit<StepperProps, 'children' | 'less'> {
  readonly less: Step
  readonly value: number
  /** «20 pezzi», mai «1 collo» (STILE-E.md). */
  readonly unit?: string
}

/** Quanti se ne ordinano: «−, 2, +», e sotto «48 pezzi». A 1 il meno diventa un cestino: premendolo la riga se ne va. */
export function Quantity({ value, unit, less, size = 'normal', ...rest }: QuantityProps) {
  return (
    <Stepper {...rest} size={size} less={{ ...less, icon: value === 1 ? Trash2 : Minus }}>
      <span>
        <b className={cn('strong block leading-[0.9]', SIZES[size].number)}>{value}</b>
        {unit && <span className="mt-0.75 block leading-none font-semibold whitespace-nowrap text-muted-foreground">{unit}</span>}
      </span>
    </Stepper>
  )
}
