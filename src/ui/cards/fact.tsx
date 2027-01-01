'use client'

import { cn } from 'cn'
import type { ReactNode } from 'react'
import { NoticeMark } from '../parts/notice-mark'
import { Picture } from '../parts/picture'
import { Tile } from '../parts/tile'

interface FactProps {
  readonly picture: ReactNode
  readonly number: string
  readonly words: string
  /** Finito: lo zero è rosso, su un fondo rosa. */
  readonly isMissing?: boolean
  /** Ferma tutto il resto: nell'angolo c'è il segno di un avviso grave. */
  readonly isUrgent?: boolean
  /** In una cassa la cifra è appena più piccola. */
  readonly small?: boolean
  /** Sotto c'è una riga in più: si scrive stretto e l'immagine si stringe, così ognuna resta su una riga. */
  readonly isTight?: boolean
  readonly children?: ReactNode
}
/** Un numero grande con la sua immagine, e sotto che cosa conta. Due per riga. */
export function Fact({ picture, number, words, isMissing = false, isUrgent = false, small = false, isTight = false, children }: FactProps) {
  return (
    <Tile className={cn('col-span-3 grid h-24.5 items-center p-2 low:h-21.75 low:py-1.5 leading-[1.08] font-semibold', isTight ? 'grid-cols-[60px_minmax(0,1fr)] gap-2.5 pr-1.5' : 'grid-cols-[74px_minmax(0,1fr)] gap-3 pr-3')}>
      {isUrgent && <NoticeMark level="urgent" corner />}
      <Picture tone={isMissing ? 'loss' : 'plain'} className="h-full">{picture}</Picture>
      <div><b className={cn('strong block min-h-[0.92em] tracking-[-0.03em]', small ? 'text-[36px]' : 'text-[40px]', 'leading-[0.92]', isMissing && 'text-loss')}>{number}</b>{isTight ? <span className="block font-condensed whitespace-nowrap">{words}</span> : words}{children}</div>
    </Tile>
  )
}
