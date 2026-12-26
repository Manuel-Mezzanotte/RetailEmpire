'use client'

import { cn } from 'cn'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Button } from '../parts/button'
import { BACKGROUND } from './backdrop'

/** SC-170: di quanto crescono le misure, da 1 nella finestra più piccola a 1,6 in quella da 1920 × 1080. Si scrive `calc(52 * var(--grow))`. */
const GROW = '[--grow:clamp(1px,min(1px+(100vw-1152px)/1280,1px+(100vh-620px)/766),1.6px)]'

/** Una pagina che prende tutta la finestra, per ciò che si sceglie prima di giocare: in alto si torna al menu, sotto c'è il resto, in colonna. */
export function WidePage({ onLeave, children }: { readonly onLeave: () => void; readonly children: ReactNode }) {
  const { toMenu } = useTexts(entry).newGame.buttons
  return (
    <main className="h-full overflow-hidden" style={{ background: BACKGROUND }}>
      <div className={cn('mx-auto flex h-full max-h-[1080px] max-w-[1920px] flex-col gap-4 px-[clamp(32px,32px+(100vw-1280px)*.1,96px)] pt-4 pb-6', GROW)}>
        <Button tone="quiet" icon={ChevronLeft} onClick={onLeave} className="self-start">{toMenu}</Button>
        {children}
      </div>
    </main>
  )
}
