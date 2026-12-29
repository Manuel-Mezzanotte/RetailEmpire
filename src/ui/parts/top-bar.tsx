'use client'

import { cn } from 'cn'
import { Bell, ChevronDown, CircleHelp, Pause, Play, Settings } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import type { Cents } from '@/shared/basics'
import type { BarPage } from '@/shared/pages/bar'
import { bars, bell as bellTexts, finance, format } from '@/text'
import { useLanguage, useTexts } from '../language'
import { Badge } from './amount'
import { IconButton, leaveAfterClick, onlyFirst } from './button'
import { FillBar } from './fill-bar'
import { Icon } from './icon'
import { Info } from './info'
import { NoticeMark } from './notice-mark'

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

/** Una voce della barra: una tessera bassa. Quelle che si premono sono più spesse. */
const READS = 'tile flex h-9.5 items-center gap-2 rounded-[13px] px-3.5 font-semibold'
const PRESSES = 'flex h-9.5 items-center gap-1.5 rounded-[13px] px-3.25 [--thick:5px]'
const ALONE = 'h-9.5 w-10 [--thick:5px]'

/**
 * La barra in alto: campana, livello, punti sviluppo, saldo, ora, stato, pausa, ingranaggio, «?», sempre in quest'ordine (SC-29). Sono
 * tessere bianche sopra il negozio, senza una striscia dietro (AS-27): nello spazio fra una e l'altra si clicca il negozio.
 */
export function TopBar({ bar, onBell, bellOpen = false, onBalance, onState, stateOpen = false, onPause, cloud, onSettings, onManual }: TopBarProps) {
  const { level, xp, xpNeeded, points, balance, minute, day, year, paused, state } = bar
  const { top: { words, info }, sections } = useTexts(bars), row = useFitting()
  const gained = xpNeeded === null ? null : words.xp({ xp, needed: xpNeeded })
  const time = words.time({ minute, day }), date = words.day({ day }), which = year > 1 ? words.year({ year }) : null
  return (
    <header ref={row} className="group/bar pointer-events-none flex h-bar-top items-end justify-between gap-6 px-3.5 whitespace-nowrap **:data-item:pointer-events-auto">
      <div className="flex items-center gap-2.25">
        <BellButton {...bar.bell} isOpen={bellOpen} onClick={onBell} />
        <span data-item className={READS} title={gained ?? undefined}>
          {words.level({ level })}
          {xpNeeded !== null && <FillBar value={xp} of={xpNeeded} tone="plain" className="w-23" />}
          {gained && <span className="font-normal text-muted-foreground group-data-[without~=xp]/bar:hidden">{gained}</span>}
        </span>
        {points > 0 && (
          <span data-item className={cn(READS, 'gap-0.5 pr-1')}>
            <Badge>{words.points({ points })}</Badge>
            <Info onBar about={words.pointsAre}>{info.points}</Info>
          </span>
        )}
      </div>
      <div className="flex items-center gap-2.25">
        <BalanceButton balance={balance} onClick={onBalance} />
        <span data-item className={READS} title={which ? `${time} · ${date}, ${which}` : undefined}>
          {time}
          <span className="font-normal text-muted-foreground">{date}{which && <span className="group-data-[without~=year]/bar:hidden">, {which}</span>}</span>
          {paused && <Paused />}
        </span>
        <StateButton isOpen={stateOpen} onClick={onState}>{words[state]}</StateButton>
        <span data-item className="flex items-center gap-2.25">
          <PauseButton paused={paused} onPause={onPause} className={ALONE} />
          {cloud}
          {onSettings && <IconButton icon={Settings} label={sections.buttons.settings} onClick={onSettings} className={ALONE} />}
          <IconButton icon={CircleHelp} label={sections.buttons.manual} onClick={onManual} className={ALONE} />
        </span>
      </div>
    </header>
  )
}

interface OpensProps {
  readonly isOpen: boolean
  readonly onClick: () => void
  readonly label?: string
  readonly className?: string
  readonly children: ReactNode
}
/** Una voce che apre la sua finestrella, e resta gialla finché è aperta. */
function Opens({ isOpen, onClick, label, className, children }: OpensProps) {
  return (
    <button
      data-item
      type="button"
      aria-label={label}
      title={label}
      aria-expanded={isOpen}
      data-chosen={isOpen || undefined}
      // un doppio clic la aprirebbe e la chiuderebbe
      onClickCapture={onlyFirst}
      className={cn('press', PRESSES, className)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      {children}
    </button>
  )
}

/** Quanti avvisi sono da leggere, e accanto il segno del più grave ancora da sistemare, anche se è già letto. */
function BellButton({ unread, worst, isOpen, onClick }: Pick<BarPage['bell'], 'unread' | 'worst'> & { readonly isOpen: boolean; readonly onClick: () => void }) {
  const { words } = useTexts(bellTexts), { count } = format[useLanguage()]
  return (
    <Opens isOpen={isOpen} onClick={onClick} label={unread > 0 ? words.unread({ unread }) : words.notices} className="min-w-10 justify-center gap-2">
      <Icon of={Bell} />
      {unread > 0 && <span>{count(unread)}</span>}
      {worst && <NoticeMark small level={worst} />}
    </Opens>
  )
}

/** «Aperto», «In chiusura», «Chiuso». Sotto si apre la sua finestrella. */
function StateButton({ children, ...opens }: { readonly children: string; readonly isOpen: boolean; readonly onClick: () => void }) {
  return <Opens {...opens}><span>{children}</span><Icon of={ChevronDown} size={18} bold /></Opens>
}

/** Il saldo, uguale nella barra e in cima al tablet. Sotto zero accanto al colore c'è il segno meno (AS-30). */
export function Balance({ balance, className }: { readonly balance: Cents; readonly className?: string }) {
  return <b className={cn('strong text-lg', balance < 0 ? 'text-loss' : 'text-gain', className)}>{format[useLanguage()].money(balance)}</b>
}

/** Nella barra il saldo si clicca (SC-29). */
function BalanceButton({ balance, onClick }: { readonly balance: Cents; readonly onClick: () => void }) {
  return (
    <button
      data-item
      type="button"
      title={useTexts(finance).account.words.title}
      className={cn('press', PRESSES)}
      onClick={(event) => {
        leaveAfterClick(event)
        onClick()
      }}
    >
      <Balance balance={balance} />
    </button>
  )
}

/** Due barrette; un triangolo, su un tasto giallo, se è fermo (SC-29). */
export function PauseButton({ paused, onPause, className }: PauseProps & { readonly className?: string }) {
  const { buttons } = useTexts(bars).top
  return <IconButton icon={paused ? Play : Pause} label={paused ? buttons.resume : buttons.pause} chosen={paused} onClick={() => onPause(!paused)} className={className} />
}

/** «In pausa», accanto all'ora (SC-30). */
export const Paused = () => <span className="rounded-lg bg-foreground px-2 leading-6 font-semibold text-white">{useTexts(bars).top.words.paused}</span>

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
