'use client'

import { cn } from 'cn'
import type { Notice } from '@/shared/notices'
import { sayNotice } from '@/text'
import { useLanguage } from '../language'
import { leaveAfterClick } from '../parts/button'
import { goalOf } from './goal'

interface WhatProps {
  readonly notice: Notice
  readonly onClick: () => void
  readonly className?: string
}

/** Che cosa succede: la prima riga di un avviso. Se porta da qualche parte (SC-127) si clicca tutto il suo riquadro, che dev'essere `relative`. */
export function What({ notice, onClick, className }: WhatProps) {
  const { first } = sayNotice(notice, useLanguage())
  if (!goalOf(notice.goTo)) return <span className={className}>{first}</span>
  return (
    <button
      type="button"
      className={cn('cursor-pointer text-left after:absolute after:inset-0', className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      {first}
    </button>
  )
}
