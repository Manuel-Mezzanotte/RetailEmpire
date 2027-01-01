import type { LucideIcon } from 'lucide-react'

interface IconProps {
  readonly of: LucideIcon
  readonly size?: number
  /** «+», «−», la spunta, le frecce: segni che stanno da soli, con il tratto più grosso. */
  readonly bold?: boolean
}

/** Un'icona dell'interfaccia: un tratto solo, con gli angoli tondi e un colore (AS-138). Chi legge ad alta voce non la nomina. */
export function Icon({ of: Shape, size = 20, bold = false }: IconProps) {
  return <Shape size={size} strokeWidth={bold ? 3 : size > 28 ? 2.2 : 2.5} aria-hidden className="shrink-0" />
}
