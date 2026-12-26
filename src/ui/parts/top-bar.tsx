'use client'

import { cn } from 'cn'
import { Pause, Play, Settings } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import type { Cents } from '@/shared/basics'
import type { BarPage } from '@/shared/pages/bar'
import { bars, format } from '@/text'
import { useLanguage, useTexts } from '../language'
import { IconButton } from './button'

interface PauseProps {
  readonly paused: boolean
  readonly onPause: (on: boolean) => void
}

interface TopBarProps extends Pick<PauseProps, 'onPause'> {
  readonly bar: BarPage
  /** L'ingranaggio: c'è solo se c'è che cosa aprire (SC-15). */
  readonly onSettings?: () => void
}

/**
 * La barra in alto: livello, punti sviluppo, saldo, ora, stato, pausa, ingranaggio, sempre in quest'ordine (SC-29). Le voci si leggono; per
 * ora si premono solo gli ultimi due. L'ora sta nel mezzo, e non si sposta quando il saldo guadagna una cifra.
 */
export function TopBar({ bar, onPause, onSettings }: TopBarProps) {
  const { level, xp, xpNeeded, points, balance, minute, day, year, paused, state } = bar
  const { top: { words }, sections } = useTexts(bars), row = useFitting()
  const gained = xpNeeded === null ? null : words.xp({ xp, needed: xpNeeded })
  const time = words.time({ minute, day }), date = words.day({ day }), which = year > 1 ? words.year({ year }) : null
  return (
    <header ref={row} className="group/bar grid h-bar-top grid-cols-[1fr_auto_1fr] items-center gap-6 on-bar pr-2 pl-4 whitespace-nowrap">
      <div className="flex items-center gap-6">
        <span className="flex items-center gap-2" title={gained ?? undefined}>
          <span className="font-semibold">{words.level({ level })}</span>
          {xpNeeded !== null && <LevelBar xp={xp} needed={xpNeeded} />}
          {gained && <span className="text-sm group-data-[without~=xp]/bar:hidden">{gained}</span>}
        </span>
        {points > 0 && <span className="font-semibold text-points">{words.points({ points })}</span>}
        <Balance balance={balance} />
      </div>
      <div className="flex items-center gap-3" title={which ? `${time} · ${date}, ${which}` : undefined}>
        <span>
          <span className="font-semibold">{time}</span> · {date}
          {which && <span className="group-data-[without~=year]/bar:hidden">, {which}</span>}
        </span>
        {paused && <Paused />}
      </div>
      <div className="flex items-center justify-end gap-4">
        <span className="font-semibold">{words[state]}</span>
        <span className="flex items-center gap-1">
          <PauseButton paused={paused} onPause={onPause} />
          {onSettings && <IconButton icon={Settings} label={sections.buttons.settings} onClick={onSettings} className="hover:bg-white/15" />}
        </span>
      </div>
    </header>
  )
}

/** Il saldo, uguale nella barra e in cima al tablet. Sotto zero accanto al colore c'è il segno meno (AS-30). */
export function Balance({ balance }: { readonly balance: Cents }) {
  return <span className={cn('text-lg font-semibold', balance < 0 ? 'text-bar-urgent' : 'text-bar-balance')}>{format[useLanguage()].money(balance)}</span>
}

/** Due barrette; un triangolo se è fermo (SC-29). */
export function PauseButton({ paused, onPause }: PauseProps) {
  const { buttons } = useTexts(bars).top
  return <IconButton icon={paused ? Play : Pause} label={paused ? buttons.resume : buttons.pause} onClick={() => onPause(!paused)} className="hover:bg-white/15" />
}

/** «In pausa», accanto all'ora (SC-30). */
export const Paused = () => <span className="rounded-full bg-white/20 px-2.5 text-sm leading-6 font-semibold">{useTexts(bars).top.words.paused}</span>

/** Quanta strada si è fatta verso il livello dopo. Il numero sta accanto, o fermando il mouse. */
function LevelBar({ xp, needed }: { readonly xp: number; readonly needed: number }) {
  return (
    <span className="h-2 w-20 overflow-hidden rounded-full bg-white/25" aria-hidden>
      <span className="block h-full rounded-full bg-white" style={{ width: `${(100 * xp) / needed}%` }} />
    </span>
  )
}

/** Che cosa si toglie dalla barra se non ci sta: prima gli XP, poi anche l'anno (SC-194). Restano fermando il mouse sulla loro voce. */
const REMOVED = ['', 'xp', 'xp year'] as const
/** Da qui in su gli XP si vedono, se ci stanno; sotto, solo fermando il mouse (SC-170). */
const WIDE = 1280

/**
 * Guarda se la barra ci sta, ogni volta che cambia ciò che c'è scritto o la finestra. Lo scrive nella pagina e non in uno stato di React:
 * per saperlo bisogna provare, e non si deve vedere.
 */
function useFitting(): RefObject<HTMLElement | null> {
  const row = useRef<HTMLElement>(null)
  const fit = (): void => {
    const bar = row.current
    if (!bar) return
    for (const removed of window.innerWidth < WIDE ? REMOVED.slice(1) : REMOVED) {
      bar.dataset.without = removed
      if (bar.scrollWidth <= bar.clientWidth) return
    }
  }
  useLayoutEffect(fit)
  useEffect(() => {
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  })
  return row
}
