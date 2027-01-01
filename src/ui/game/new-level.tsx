'use client'

import { cn } from 'cn'
import { useEffect, useState } from 'react'
import type { BarPage } from '@/shared/pages/bar'
import { bars } from '@/text'
import { useTexts } from '../language'
import { Badge } from '../parts/amount'

type Reached = Pick<BarPage, 'level' | 'points'>

/** Quanto si legge, in millesimi di secondo veri: di più degli altri effetti (AS-101), perché succede di rado. */
const LASTS = 4_000

/**
 * Il livello appena raggiunto, finché lo si dice (AS-106), con i punti ricevuti. Nessun messaggio lo annuncia: si confronta la barra con com'era. La
 * prima che arriva non conta, perché una partita riaperta al livello 12 non l'ha appena raggiunto.
 */
export function useNewLevel(bar: Reached | null): Reached | null {
  const [last, setLast] = useState<Reached | null>(null), [reached, setReached] = useState<Reached | null>(null)
  if (bar && (bar.level !== last?.level || bar.points !== last.points)) {
    setLast({ level: bar.level, points: bar.points })
    if (last && bar.level > last.level) setReached({ level: bar.level, points: bar.points - last.points })
  }
  useEffect(() => {
    if (!reached) return
    const end = setTimeout(() => setReached(null), LASTS)
    return () => clearTimeout(end)
  }, [reached])
  return reached
}

interface NewLevelProps {
  readonly reached: Reached | null
  /** Nella testata del tablet, su una riga; se no sul negozio, sotto la barra in alto. */
  readonly inTablet?: boolean
}
/** «Livello 2», e accanto i punti ricevuti. Il gioco non si ferma, e sotto si clicca lo stesso. Il pezzo resta sempre nella pagina: così chi legge ad alta voce sente che è cambiato. */
export function NewLevel({ reached, inTablet = false }: NewLevelProps) {
  const { words } = useTexts(bars).top
  return (
    <div role="status" className={cn('pointer-events-none!', !inTablet && 'absolute top-15 left-1/2 -translate-x-1/2 low:top-13')}>
      {reached && (
        <div className={cn('flex items-center gap-3 transition-[translate,opacity] duration-200 ease-out starting:-translate-y-3 starting:opacity-0 motion-reduce:transition-none', !inTablet && 'on-bar rounded-2xl px-4.5 py-2 narrow:gap-2 narrow:px-3.5')}>
          <p className={cn('strong', inTablet ? 'text-lg' : 'text-[23px] leading-tight narrow:text-lg')}>{words.reached({ level: reached.level })}</p>
          {reached.points > 0 && <Badge>{words.received({ points: reached.points })}</Badge>}
        </div>
      )}
    </div>
  )
}
