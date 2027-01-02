import { cn } from 'cn'

const TONES = {
  goods: 'from-fill to-fill-low', plain: 'from-foreground to-foreground',
  well: 'from-mood-well to-mood-well-low', so: 'from-mood-so to-mood-so-low', badly: 'from-mood-badly to-mood-badly-low',
} as const

interface FillBarProps {
  readonly value: number
  readonly of: number
  /** Blu scuro, `plain`, per ciò che non è merce: la strada verso il livello. Gli ultimi tre dicono come sta una persona: bene, così così, male. */
  readonly tone?: keyof typeof TONES
  readonly className?: string
}

/** Quanto è pieno, o quanta strada si è fatta. Il numero è sempre scritto accanto, quindi chi legge ad alta voce qui non sente niente. */
export function FillBar({ value, of, tone = 'goods', className }: FillBarProps) {
  const full = of > 0 ? Math.min(1, Math.max(0, value / of)) : 0
  return (
    <span aria-hidden className={cn('block h-3.25 overflow-hidden rounded-[7px] bg-fill-empty shadow-[inset_0_2px_0_#c2d1dc]', className)}>
      <span className={cn('block h-full rounded-[7px] bg-linear-to-b', TONES[tone])} style={{ width: `${full * 100}%` }} />
    </span>
  )
}
