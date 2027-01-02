'use client'

import { ChevronRight } from 'lucide-react'
import type { ManualEntry } from '@/text'
import { Icon } from '../parts/icon'
import { Scroller } from '../parts/scroller'
import { TileButton } from '../parts/tile'

interface QuestionsProps {
  readonly label: string
  readonly entries: readonly ManualEntry[]
  readonly open: string
  readonly onOpen: (id: string) => void
}

/** Quante domande vicine ci stanno in fondo; una di meno in una finestra stretta. */
const NEAR = 3

/** In fondo a una voce, le altre domande dello stesso argomento (SC-157). Si comincia da quella che viene dopo: così, una dopo l'altra, si leggono tutte. Se sono lunghe vanno su due righe. */
export function NearQuestions({ label, entries, open, onOpen }: QuestionsProps) {
  const at = entries.findIndex(({ id }) => id === open), others = [...entries.slice(at + 1), ...entries.slice(0, at)]
  return (
    <nav aria-label={label} className="flex shrink-0 gap-3">
      {others.slice(0, NEAR).map(({ id, question }) => (
        <TileButton key={id} onClick={() => onOpen(id)} className="flex min-h-11.5 min-w-0 items-center gap-2 rounded-[14px] px-4.25 py-1.5 text-left leading-tight text-balance low:min-h-10 low:py-1 narrow:nth-[n+3]:hidden">
          <span>{question}</span><Icon of={ChevronRight} size={19} bold />
        </TileButton>
      ))}
    </nav>
  )
}

/** Ciò che si è trovato cercando, al posto degli argomenti. Scorre da solo se è tanto; la risposta accanto resta ferma. */
export function FoundQuestions({ label, entries, open, onOpen }: QuestionsProps) {
  return (
    <nav aria-label={label} className="min-h-0">
      <Scroller>
        <ul className="grid gap-2.5 pb-2">
          {entries.map(({ id, question }) => (
            <li key={id}><TileButton as="page" chosen={id === open} onClick={() => onOpen(id)} className="min-h-13 w-full rounded-[15px] px-4 py-2 text-left leading-tight low:min-h-11 low:px-3">{question}</TileButton></li>
          ))}
        </ul>
      </Scroller>
    </nav>
  )
}
