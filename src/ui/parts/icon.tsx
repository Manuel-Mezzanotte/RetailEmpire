import type { LucideIcon } from 'lucide-react'

/** Un'icona dell'interfaccia: un tratto solo, sempre dello stesso spessore, un colore (AS-138). Chi legge ad alta voce non la nomina. */
export function Icon({ of: Shape, size = 18 }: { readonly of: LucideIcon; readonly size?: number }) {
  return <Shape size={size} strokeWidth={1.75} absoluteStrokeWidth aria-hidden className="shrink-0" />
}
