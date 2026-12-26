'use client'

import { cn } from 'cn'
import type { NoticeLevel } from '@/shared/notices'
import { bell } from '@/text'
import { useTexts } from '../language'

const SIGN = { urgent: '!!', warning: '!', info: 'i' } as const satisfies Record<NoticeLevel, string>
const NAME = { urgent: 'urgent', warning: 'warning', info: 'news' } as const satisfies Record<NoticeLevel, string>
const LIGHT = { urgent: 'text-bar-urgent', warning: 'text-bar-warning', info: 'text-bar-info' } as const satisfies Record<NoticeLevel, string>
const FULL = { urgent: 'bg-urgent', warning: 'bg-warning', info: 'bg-info' } as const satisfies Record<NoticeLevel, string>

interface SignProps {
  readonly level: NoticeLevel
  /** Sul vetro scuro delle barre: lì è una scritta chiara (AS-139), sullo schermo chiaro un bollo pieno. */
  readonly onBar?: boolean
  /** L'avviso è finito: il segno resta, il colore no. */
  readonly over?: boolean
}

/** Quanto è grave un avviso: mai solo il colore, c'è sempre il segno (AS-30). */
export function Sign({ level, onBar = false, over = false }: SignProps) {
  const name = useTexts(bell).words[NAME[level]]
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn('font-bold', onBar ? LIGHT[level] : ['grid size-6 shrink-0 place-items-center rounded-full text-sm text-white', over ? 'bg-muted-foreground' : FULL[level]])}
    >
      {SIGN[level]}
    </span>
  )
}
