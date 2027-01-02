'use client'

import { cn } from 'cn'
import { SegmentKey, type Segment, type SegmentSize } from './segments'

interface TabsProps<Id extends string> {
  /** Che cosa si sceglie: lo dice chi legge ad alta voce. */
  readonly label: string
  readonly all: readonly Segment<Id>[]
  readonly chosen: Id | null
  readonly onChoose: (id: Id) => void
  /** `stack`: le categorie di «Costruisci» e i reparti di «Ordina», larghi uguali; `list`: le voci del manuale, una sotto l'altra. */
  readonly size?: SegmentSize
  readonly className?: string
}

/** Le pagine di una sezione, le categorie, i reparti, le voci del manuale: quella che si sta guardando è gialla e abbassata (SC-70). */
export function Tabs<Id extends string>({ label, all, chosen, onChoose, size = 'normal', className }: TabsProps<Id>) {
  return (
    <nav aria-label={label} className={cn('flex', size === 'list' ? 'flex-col gap-3 low:gap-2.25' : size === 'stack' ? 'shrink-0 gap-2.5 *:min-w-0 *:flex-1 narrow:gap-2 low:gap-1.5' : 'gap-2.5', className)}>
      {all.map((one) => <SegmentKey key={one.id} {...one} chosen={one.id === chosen} as="page" size={size} onChoose={onChoose} />)}
    </nav>
  )
}
