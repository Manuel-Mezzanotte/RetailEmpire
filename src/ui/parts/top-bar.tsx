'use client'

import { cn } from 'cn'
import { Bell, ChevronDown, CircleHelp, Pause, Play, Settings } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import type { Cents } from '@/shared/basics'
import type { BarPage } from '@/shared/pages/bar'
import { bars, bell as bellTexts, finance, format } from '@/text'
import { useLanguage, useTexts } from '../language'
import { Sign } from '../notices/sign'
import { IconButton, leaveAfterClick, onlyFirst } from './button'
import { Icon } from './icon'
import { Info } from './info'

interface PauseProps {
  readonly paused: boolean
  readonly onPause: (on: boolean) => void
}

interface TopBarProps extends Pick<PauseProps, 'onPause'> {
  readonly bar: BarPage
  readonly onBell: () => void
  /** Se la finestrella degli avvisi è aperta. */
  readonly bellOpen?: boolean
  /** Il saldo apre il conto del giorno. */
  readonly onBalance: () => void
  /** Lo stato del negozio apre «Apertura» (SC-133). */
  readonly onState: () => void
  readonly stateOpen?: boolean
  /** La nuvola sbarrata, accanto all'ingranaggio: la dà chi salva la partita, quando una copia è da sincronizzare (SC-31). */
  readonly cloud?: ReactNode
  /** L'ingranaggio: c'è solo se c'è che cosa aprire (SC-15). */
  readonly onSettings?: () => void
  /** Il «?» apre il manuale: c'è sempre (PA-110). */
  readonly onManual: () => void
}

/**
 * La barra in alto: campana, livello, punti sviluppo, saldo, ora, stato, pausa, ingranaggio, «?», sempre in quest'ordine (SC-29). Le voci si
 * leggono; per ora si premono la campana, il saldo e le ultime quattro. L'ora sta nel mezzo, e non si sposta quando il saldo guadagna una cifra.
 */
export function TopBar({ bar, onBell, bellOpen = false, onBalance, onState, stateOpen = false, onPause, cloud, onSettings, onManual }: TopBarProps) {
  const { level, xp, xpNeeded, points, balance, minute, day, year, paused, state } = bar
  const { top: { words, info }, sections } = useTexts(bars), row = useFitting()
  const gained = xpNeeded === null ? null : words.xp({ xp, needed: xpNeeded })
  const time = words.time({ minute, day }), date = words.day({ day }), which = year > 1 ? words.year({ year }) : null
  return (
    <header ref={row} className="group/bar grid h-bar-top grid-cols-[1fr_auto_1fr] items-center gap-6 on-bar px-2 whitespace-nowrap">
      <div className="flex items-center gap-6">
        <BellButton {...bar.bell} isOpen={bellOpen} onClick={onBell} />
        <span className="flex items-center gap-2" title={gained ?? undefined}>
          <span className="font-semibold">{words.level({ level })}</span>
          {xpNeeded !== null && <LevelBar xp={xp} needed={xpNeeded} />}
          {gained && <span className="text-sm group-data-[without~=xp]/bar:hidden">{gained}</span>}
        </span>
        {points > 0 && (
          <span className="-mr-3 flex items-center gap-0.5 font-semibold text-points">
            {words.points({ points })}
            <Info onBar about={words.pointsAre}>{info.points}</Info>
          </span>
        )}
        <BalanceButton balance={balance} onClick={onBalance} />
      </div>
      <div className="flex items-center gap-3" title={which ? `${time} · ${date}, ${which}` : undefined}>
        <span>
          <span className="font-semibold">{time}</span> · {date}
          {which && <span className="group-data-[without~=year]/bar:hidden">, {which}</span>}
        </span>
        {paused && <Paused />}
      </div>
      <div className="flex items-center justify-end gap-2">
        <StateButton isOpen={stateOpen} onClick={onState}>{words[state]}</StateButton>
        <span className="flex items-center gap-1">
          <PauseButton paused={paused} onPause={onPause} />
          {cloud}
          {onSettings && <IconButton icon={Settings} label={sections.buttons.settings} onClick={onSettings} className="hover:bg-white/15" />}
          <IconButton icon={CircleHelp} label={sections.buttons.manual} onClick={onManual} className="hover:bg-white/15" />
        </span>
      </div>
    </header>
  )
}

/** Quanti avvisi sono da leggere, e accanto il segno del più grave ancora da sistemare, anche se è già letto. */
function BellButton({ unread, worst, isOpen, onClick }: Pick<BarPage['bell'], 'unread' | 'worst'> & { readonly isOpen: boolean; readonly onClick: () => void }) {
  const { words } = useTexts(bellTexts), { count } = format[useLanguage()], name = unread > 0 ? words.unread({ unread }) : words.notices
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      aria-expanded={isOpen}
      // un doppio clic la aprirebbe e la chiuderebbe
      onClickCapture={onlyFirst}
      className="-mr-3 flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 font-semibold transition-colors hover:bg-black/25 aria-expanded:bg-black/25"
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      <Icon of={Bell} />
      {unread > 0 && count(unread)}
      {worst && <Sign level={worst} onBar />}
    </button>
  )
}

/** «Aperto», «In chiusura», «Chiuso». Sotto si apre la sua finestrella. */
function StateButton({ children, isOpen, onClick }: { readonly children: string; readonly isOpen: boolean; readonly onClick: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      // un doppio clic la aprirebbe e la chiuderebbe
      onClickCapture={onlyFirst}
      className="flex min-h-9 cursor-pointer items-center gap-1 rounded-xl pr-2 pl-3 font-semibold transition-colors hover:bg-black/25 aria-expanded:bg-black/25"
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      {children}
      <Icon of={ChevronDown} />
    </button>
  )
}

/** Il saldo, uguale nella barra e in cima al tablet. Sotto zero accanto al colore c'è il segno meno (AS-30). */
export function Balance({ balance }: { readonly balance: Cents }) {
  return <span className={cn('text-lg font-semibold', balance < 0 ? 'text-bar-urgent' : 'text-bar-balance')}>{format[useLanguage()].money(balance)}</span>
}

/** Nella barra il saldo si clicca (SC-29). Il bordo in più non lo sposta: sta dov'era. */
function BalanceButton({ balance, onClick }: { readonly balance: Cents; readonly onClick: () => void }) {
  return (
    <button
      type="button"
      title={useTexts(finance).account.words.title}
      className="-mx-2 flex min-h-9 cursor-pointer items-center rounded-xl px-2 transition-colors hover:bg-black/25"
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      <Balance balance={balance} />
    </button>
  )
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
