'use client'

import type { ManualEntry } from '@/text'
import { leaveAfterClick } from '../parts/button'

interface QuestionsProps {
  readonly label: string
  readonly entries: readonly ManualEntry[]
  readonly open: string
  readonly onOpen: (id: string) => void
}

/** Le domande fra cui si sceglie. Scorrono da sole se sono tante; la risposta accanto resta ferma. */
export function Questions({ label, entries, open, onOpen }: QuestionsProps) {
  return (
    <nav aria-label={label} className="flex w-72 shrink-0 flex-col gap-1 self-stretch overflow-y-auto overscroll-contain">
      {entries.map(({ id, question }) => (
        <button
          key={id}
          type="button"
          aria-current={id === open || undefined}
          className="cursor-pointer rounded-xl px-3 py-2 text-left transition-colors hover:bg-accent aria-current:bg-accent aria-current:font-semibold"
          onClick={(event) => {
            leaveAfterClick(event)
            onOpen(id)
          }}
        >
          {question}
        </button>
      ))}
    </nav>
  )
}
