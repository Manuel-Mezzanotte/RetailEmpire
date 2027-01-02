'use client'

import { cn } from 'cn'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Icon } from './icon'
import { Picture } from './picture'
import { TileButton } from './tile'

export interface Segment<Id> {
  readonly id: Id
  readonly name: string
  readonly icon?: LucideIcon
  /** Una miniatura, `<Cutout model={…} />`: le categorie di «Costruisci» e i reparti di «Ordina». */
  readonly picture?: ReactNode
  /** Quanti ne aspettano: «Da sistemare 3». */
  readonly count?: number
  /** Perché adesso non si può scegliere: resta al suo posto, spento (SC-10). Si legge fermandoci il mouse. */
  readonly why?: string | null
  /** La lingua in cui è scritto, se non è quella del gioco. */
  readonly lang?: string
}

/** Quanto è alto un tasto. `stack` ha l'immagine sopra e il nome sotto, e in una finestra bassa solo il nome: le categorie di «Costruisci» e i reparti di «Ordina»; `list` è una voce del manuale, una sotto l'altra. */
const SIZES = {
  small: 'h-9.5 rounded-[13px] px-3.5 [--thick:5px]',
  normal: 'h-10.5 rounded-[14px] px-4 low:h-9.5',
  stack: 'h-23 flex-col gap-1.25 rounded-2xl p-1.5 pb-2.25 text-[17px] leading-[1.1] narrow:text-base low:h-9.5 low:justify-center low:rounded-[13px] low:px-1 low:py-0 low:font-condensed low:text-[17px] low:[--thick:5px]',
  list: 'h-13 w-full gap-3.25 rounded-[15px] px-4 text-[17px] low:h-11 low:gap-2.5 low:px-3 low:text-base',
} as const
/** Da qui in su, sotto un'immagine, un nome si scrive più stretto: «Conserve e salse». */
const LONG = 13
export type SegmentSize = keyof typeof SIZES

interface SegmentKeyProps<Id> extends Segment<Id> {
  readonly chosen: boolean
  readonly as: 'choice' | 'page'
  readonly size: SegmentSize
  readonly onChoose: (id: Id) => void
}

/** Un tasto solo, per chi li deve disporre a modo suo. */
export function SegmentKey<Id extends string | number>({ id, name, icon, picture, count, why, lang, chosen, as, size, onChoose }: SegmentKeyProps<Id>) {
  const isStack = size === 'stack'
  return (
    <TileButton
      as={as} chosen={chosen} why={why} lang={lang} onClick={() => onChoose(id)}
      className={cn('flex shrink-0 items-center gap-2 whitespace-nowrap', SIZES[size], picture && !isStack && 'gap-2.25 pr-3.5 pl-1.25 low:px-3.25 narrow:px-3.25')}
    >
      {isStack
        ? <Picture tone={chosen ? 'chosen' : 'plain'} className="min-h-0 w-full flex-1 low:hidden">{picture ?? (icon && <Icon of={icon} size={30} />)}</Picture>
        : picture ? <Picture tone={chosen ? 'white' : 'plain'} className="h-8 w-10.5 rounded-[9px] low:hidden narrow:hidden">{picture}</Picture> : icon && <Icon of={icon} size={size === 'list' ? 22 : 20} />}
      <span className={cn(isStack && name.length > LONG && 'font-condensed tracking-normal')}>{name}{count ? ` ${count}` : ''}</span>
    </TileButton>
  )
}

interface SegmentsProps<Id> {
  /** Che cosa si sceglie: lo dice chi legge ad alta voce. */
  readonly label: string
  readonly all: readonly Segment<Id>[]
  readonly chosen: Id | null
  readonly onChoose: (id: Id) => void
  readonly size?: SegmentSize
  readonly small?: boolean
  readonly className?: string
}

/** Poche scelte in fila, tutte in vista: una è quella che vale, gialla e abbassata. */
export function Segments<Id extends string | number>({ label, all, chosen, onChoose, small = false, size = small ? 'small' : 'normal', className }: SegmentsProps<Id>) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap gap-2.5', className)}>
      {all.map((one) => <SegmentKey key={one.id} {...one} chosen={one.id === chosen} as="choice" size={size} onChoose={onChoose} />)}
    </div>
  )
}
