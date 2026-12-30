'use client'

import { cn } from 'cn'
import { use, type CSSProperties } from 'react'
import { LOOKS } from '@/catalog'
import { Avatar } from './picture'

// I ritratti stanno già pronti in public/people: una scheda aperta non fa disegnare niente al negozio. Vanno rifatti se cambiano i vestiti
// completi della fase 1 (docs/tecnica/modelli.md, 8.3); quando i vestiti si tireranno a sorte li dovrà fare lo studio.
const LOOK = 'absolute bg-contain bg-no-repeat'

interface CustomerProps {
  /** Com'è vestito, come arriva dalle regole (AS-81). */
  readonly look: number
  /** Dove sta nel suo `Picture`, e quanto è grande. */
  readonly className?: string
  readonly style?: CSSProperties
}
/** Un cliente dalla vita in su. Che è un cliente è sempre scritto accanto, quindi chi legge ad alta voce qui non sente niente. */
export const Customer = ({ look, className, style }: CustomerProps) => (
  <span aria-hidden className={cn(LOOK, 'bg-bottom', className)} style={{ ...style, backgroundImage: `url(/people/customer-${look % LOOKS}.webp)` }} />
)

/** Fermo, con qualcosa in mano, alla cassa. */
export type OwnerPose = 'idle' | 'carry' | 'scan'
/** Il proprietario in piedi, quello che si è scelto all'inizio (PA-23). Le gambe che escono dal riquadro si tagliano. */
export const Owner = ({ pose, className }: { readonly pose: OwnerPose; readonly className?: string }) => (
  <span aria-hidden className={cn(LOOK, 'bg-top', className)} style={{ backgroundImage: `url(/people/owner-${use(Avatar)}-${pose}.webp)` }} />
)
