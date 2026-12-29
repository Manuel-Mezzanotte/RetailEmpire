import { cn } from 'cn'

interface FillBarProps {
  readonly value: number
  readonly of: number
  /** Blu scuro, per ciò che non è merce: la strada verso il livello. */
  readonly tone?: 'goods' | 'plain'
  readonly className?: string
}

/** Quanto è pieno, o quanta strada si è fatta. Il numero è sempre scritto accanto, quindi chi legge ad alta voce qui non sente niente. */
export function FillBar({ value, of, tone = 'goods', className }: FillBarProps) {
  const full = of > 0 ? Math.min(1, Math.max(0, value / of)) : 0
  return (
    <span aria-hidden className={cn('block h-3.25 overflow-hidden rounded-[7px] bg-fill-empty shadow-[inset_0_2px_0_#c2d1dc]', className)}>
      <span className={cn('block h-full rounded-[7px]', tone === 'goods' ? 'bg-linear-to-b from-fill to-fill-low' : 'bg-foreground')} style={{ width: `${full * 100}%` }} />
    </span>
  )
}
