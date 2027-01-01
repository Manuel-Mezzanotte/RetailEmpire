'use client'

import { cn } from 'cn'
import type { NoticeLevel } from '@/shared/notices'
import { bell } from '@/text'
import { useTexts } from '../language'

const MARK = { urgent: '!!', warning: '!', info: 'i' } as const satisfies Record<NoticeLevel, string>
const NAME = { urgent: 'urgent', warning: 'warning', info: 'news' } as const satisfies Record<NoticeLevel, string>
const COLOR = { urgent: 'bg-urgent', warning: 'bg-warning-mark', info: 'bg-info' } as const satisfies Record<NoticeLevel, string>

interface NoticeMarkProps {
  readonly level: NoticeLevel
  /** Sporge dall'angolo in alto a sinistra della sua tessera; se no sta nella riga. */
  readonly corner?: boolean
  readonly small?: boolean
}

/** Quanto è grave un avviso: un quadratino con «!!», «!» o «i». Mai solo il colore (AS-30). */
export function NoticeMark({ level, corner = false, small = false }: NoticeMarkProps) {
  const name = useTexts(bell).words[NAME[level]]
  return (
    <span
      role="img" aria-label={name} title={name}
      className={cn('grid shrink-0 place-items-center leading-none tracking-tight text-white', small ? 'size-6 rounded-lg text-base' : 'size-7.5 rounded-[10px] text-xl shadow-[0_2px_0_rgb(0_0_0/25%)]', corner && 'absolute -top-1.5 -left-1.5 z-2', COLOR[level])}
    >
      <b className="strong">{MARK[level]}</b>
    </span>
  )
}
