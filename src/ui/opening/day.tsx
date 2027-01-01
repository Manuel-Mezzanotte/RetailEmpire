'use client'

import { cn } from 'cn'
import { Copy, Plus, Trash2, X } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import { HOURS_EVERY, MOST_OPENINGS } from '@/catalog'
import { bars, format, parts } from '@/text'
import { useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { Back } from '../parts/back'
import { Button, IconButton } from '../parts/button'
import { Card } from '../parts/card'
import { useOwnFocus } from '../parts/focus'
import { Icon } from '../parts/icon'
import { Stepper } from '../parts/stepper'
import { EmptySpot, Tile, TileButton } from '../parts/tile'
import { at, Line, MARKS, type Put } from './hours'
import { ALWAYS, apart, endsOf, kindOf, MIDNIGHT, MINUTE, openFor, slotsToStart, startsOf, withClosure, withoutClosure, withTime, type Side, type Slots, type Week } from './slots'

/** Sulla linea grande: da che durata un blocco ha i due segni che si tirano, e da quale anche la parola; quanto deve durare una chiusura per tenere la ✕; quanto stanno distanti due ore scritte, e quanto dai capi. */
const HANDLES = 90, WORD = 210, CROSS = 120, APART = 150, EDGE = 60
/** Quanto vicino a un blocco non si scrive l'ora della linea. */
const NEAR = 42

interface DayHoursProps {
  readonly week: Week
  readonly onChange: Put
  /** Quale giorno: 0 è lunedì. */
  readonly day: number
  readonly onBack: () => void
}
/** Un giorno in grande, al posto della settimana (SC-135): la sua linea, le sue fasce, e le chiusure in mezzo. Ogni scelta vale subito (PA-66). */
export function DayHours({ week, onChange, day, onBack }: DayHoursProps) {
  const { controls } = useShop(), { buttons, refusals, words } = useTexts(bars).opening, { close } = useTexts(parts).words, box = useRef<HTMLElement>(null)
  // mentre si tira un bordo l'orario è solo da vedere: vale quando lo si lascia, se no il negozio aprirebbe e chiuderebbe a ogni mezz'ora passata sotto le dita
  const [pulled, pull] = useState<Slots | null>(null), [before, remember] = useState<Slots | null>(null)
  // dopo Esc il bordo è già tornato: la mano che si muove ancora, prima di lasciare il mouse, non lo tira più
  const isGivenUp = useRef(false)
  const kept = week[day], slots = pulled ?? kept, kind = kindOf(slots), name = words.day({ day: day + 1 }), time = openFor(slots) * MINUTE
  const change = (next: Slots): void => onChange(week.with(day, next), box.current)
  /** «Chiuso» e «24 ore»: premuti di nuovo ridanno le fasce che c'erano. */
  const turn = (to: 'closed' | 'always'): void => {
    if (kind === to) return change(before ?? slotsToStart(week))
    if (kind === 'slots') remember(slots)
    change(to === 'closed' ? [] : ALWAYS)
  }
  const more = withClosure(slots)
  useOwnFocus(box)
  // Esc lascia il bordo che si sta tirando, poi riporta alla settimana, e un'altra volta chiude tutto
  useKeys('confirm', ({ key }) => {
    if (key !== 'Escape') return false
    if (pulled) {
      isGivenUp.current = true
      pull(null)
    } else onBack()
    return true
  })
  return (
    <Card
      ref={box} tabIndex={-1} name={name} width="opening" className="pointer-events-auto starting:translate-x-0 starting:opacity-100"
      head={(
        <div className="flex items-center gap-2.25">
          <Back named home={{ name: words.week, go: onBack }} />
          <b aria-hidden className="strong mr-auto ml-2 text-2xl leading-none">{name}</b>
          <b className={cn('strong mr-1', time > 0 ? 'text-hours-edge' : 'text-muted-foreground')}>{time > 0 ? words.openFor({ time }) : words.closed}</b>
          <IconButton icon={X} label={close} onClick={() => controls.close()} />
        </div>
      )}
      bottom={(
        <div className="grid grid-cols-[1fr_1fr_1.5fr] gap-2.5 pb-1.5">
          <TileButton chosen={kind === 'closed'} onClick={() => turn('closed')} className={KEY}><span>{buttons.closed}</span></TileButton>
          <TileButton chosen={kind === 'always'} onClick={() => turn('always')} className={KEY}><span>{buttons.always}</span></TileButton>
          <Button
            wide icon={Copy}
            onClick={() => {
              onChange(week.map(() => kept), box.current)
              onBack()
            }}
          >
            {buttons.copy}
          </Button>
        </div>
      )}
    >
      <Tile className="px-5.5 pt-3.5 pb-3 low:pt-2.5 low:pb-2">
        <DayLine
          slots={slots} onPull={(i, side, to) => { if (!isGivenUp.current) pull(withTime(kept, i, side, to)) }} onJoin={(i) => change(withoutClosure(slots, i))}
          onLeave={() => {
            if (pulled && JSON.stringify(pulled) !== JSON.stringify(kept)) change(pulled)
            pull(null)
            isGivenUp.current = false
          }}
        />
      </Tile>
      <div className="grid gap-2">
        {slots.length === 0 && <EmptySpot className="h-13" onClick={() => change(before ?? slotsToStart(week))}>{buttons.addHours}</EmptySpot>}
        <ul className="contents">
          {slots.map((slot, i) => (
            <li key={i} className="grid gap-2">
              {i > 0 && <Closure slots={slots} i={i} onJoin={() => change(withoutClosure(slots, i))} />}
              <Tile className="grid grid-cols-[78px_1fr_20px_1fr_42px] items-center gap-2 px-2.5 pt-1.75 pb-2.5 font-semibold">
                <b className="strong text-gain">{words.open}</b>
                <PickTime slots={slots} i={i} side="from" onPick={change} />
                <span aria-hidden className="text-center text-muted-foreground">–</span>
                <PickTime slots={slots} i={i} side="to" onPick={change} />
                {/* tolta l'ultima il giorno sarebbe chiuso: per quello c'è il suo pulsante */}
                <TileButton label={words.remove(slot)} title={words.remove(slot)} why={slots.length === 1 ? refusals.lastSlot : null} onClick={() => change(slots.toSpliced(i, 1))} className="grid h-8.5 place-items-center rounded-[11px] text-loss [--thick:4px] *:text-loss!">
                  <Trash2 size={17} strokeWidth={2.5} aria-hidden />
                </TileButton>
              </Tile>
            </li>
          ))}
        </ul>
        {slots.length > 0 && slots.length < MOST_OPENINGS && (
          <TileButton why={more ? null : refusals.noClosure} onClick={() => { if (more) change(more) }} className={KEY}><Icon of={Plus} bold /><span>{buttons.addClosure}</span></TileButton>
        )}
      </div>
    </Card>
  )
}
/** Un tasto largo con la scritta in mezzo. */
const KEY = 'flex h-10.5 items-center justify-center gap-2.25 rounded-[14px] px-3 low:h-9.5'

/** «Chiuso 2 ore», fra due fasce, e «Togli» che la leva. */
function Closure({ slots, i, onJoin }: { readonly slots: Slots; readonly i: number; readonly onJoin: () => void }) {
  const { buttons, words } = useTexts(bars).opening, gap = { from: slots[i - 1].to, to: slots[i].from }, dots = 'h-0 flex-1 border-t-3 border-dotted border-[#a9bdcc]'
  return (
    <div className="flex h-8 items-center gap-2.5 font-semibold text-muted-foreground">
      <span aria-hidden className={dots} />{words.closedFor({ time: (gap.to - gap.from) * MINUTE })}
      <TileButton label={words.join(gap)} title={words.join(gap)} onClick={onJoin} className="flex h-8 items-center gap-1.25 rounded-[10px] px-2.75 [--thick:4px]"><Icon of={X} size={16} bold /><span>{buttons.join}</span></TileButton>
      <span aria-hidden className={dots} />
    </div>
  )
}

/** Un'ora di una fascia, fra «−» e «+»: mezz'ora per volta, fin dove non tocca la vicina (PA-58). */
function PickTime({ slots, i, side, onPick }: { readonly slots: Slots; readonly i: number; readonly side: Side; readonly onPick: (next: Slots) => void }) {
  const { refusals, words } = useTexts(bars).opening, { clock } = format[useLanguage()], time = slots[i][side], all = side === 'from' ? startsOf(slots, i) : endsOf(slots, i), opens = side === 'from'
  const step = (by: number) => ({ label: words.step({ at: time, opens, later: by > 0 }), onClick: () => onPick(withTime(slots, i, side, time + by)) })
  return (
    <Stepper size="small" less={{ ...step(-HOURS_EVERY), why: time <= all[0] ? refusals.earliest : null }} more={{ ...step(HOURS_EVERY), why: time >= (all.at(-1) ?? time) ? refusals.latest : null }}>
      <b className="strong text-xl leading-none">{clock(time)}</b>
    </Stepper>
  )
}

interface DayLineProps {
  readonly slots: Slots
  /** Si sta tirando un bordo, e il puntatore è a quell'ora. */
  readonly onPull: (i: number, side: Side, to: number) => void
  readonly onLeave: () => void
  readonly onJoin: (i: number) => void
}
/** La giornata da 0 a 24 ore, con un blocco verde per fascia. I bordi si tirano con il mouse; con la tastiera ci sono «−» e «+», quindi chi legge ad alta voce qui non sente niente. */
function DayLine({ slots, onPull, onLeave, onJoin }: DayLineProps) {
  const { words } = useTexts(bars).opening, { clock } = format[useLanguage()], line = useRef<HTMLSpanElement>(null), held = useRef<{ readonly x: number; readonly time: number } | null>(null)
  const first = slots.at(0)?.from ?? MIDNIGHT, last = slots.at(-1)?.to ?? MIDNIGHT
  const edge = (i: number, side: Side) => ({
    onPointerDown: (event: PointerEvent<HTMLSpanElement>) => {
      if (event.button !== 0) return
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      held.current = { x: event.clientX, time: slots[i][side] }
    },
    onPointerMove: ({ clientX }: PointerEvent<HTMLSpanElement>) => {
      if (held.current && line.current) onPull(i, side, held.current.time + ((clientX - held.current.x) / line.current.clientWidth) * MIDNIGHT)
    },
    // si lascia, o il computer lo porta via: vale dov'è arrivato
    onLostPointerCapture: () => {
      held.current = null
      onLeave()
    },
  })
  return (
    <div aria-hidden className="relative my-8.5 low:my-7">
      <Hours times={slots.map(({ from }) => from)} className="bottom-full mb-2.25 text-hours-edge" clock={clock} />
      <Line ref={line} className="h-16.5 rounded-[14px] shadow-[inset_0_3px_0_#c5d4df]">
        {MARKS.filter((time) => slots.length === 0 || time < first - NEAR || time > last + NEAR).map((time) => (
          <span key={time} style={{ left: time === 0 ? '12px' : time === MIDNIGHT ? 'calc(100% - 15px)' : at(time) }} className="absolute bottom-1.25 flex w-0 justify-center leading-none text-muted-foreground">{time / 60}</span>
        ))}
        {slots.length === 0 && <span className="absolute inset-x-0 top-3.5 text-center text-lg leading-none font-semibold text-muted-foreground">{words.closed}</span>}
        {slots.map(({ from, to }, i) => (
          <span key={i} style={{ left: at(from), width: at(to - from) }} className="absolute -top-0.75 bottom-0.75 grid place-items-center rounded-[13px] bg-linear-to-b from-hours to-hours-low font-semibold text-white shadow-[0_6px_0_var(--color-hours-edge),inset_0_3px_0_rgb(255_255_255/40%)]">
            {to - from >= WORD && words.open}
            {(['from', 'to'] as const).map((side) => (
              // si prende anche un poco fuori dal blocco: è largo quanto un dito
              <span key={side} {...edge(i, side)} className={cn('absolute -top-1 -bottom-2 w-[calc(8px+min(16px,50%))] cursor-ew-resize touch-none', side === 'from' ? '-left-2' : '-right-2')}>
                {to - from >= HANDLES && <span className={cn('absolute top-5.5 h-6.5 w-1.25 rounded-[3px] bg-white shadow-[0_2px_0_rgb(0_60_35/35%)]', side === 'from' ? 'left-3.5' : 'right-3.5')} />}
              </span>
            ))}
          </span>
        ))}
        {slots.slice(1).map(({ from }, i) => from - slots[i].to >= CROSS && (
          <button key={i} type="button" tabIndex={-1} style={{ left: at((from + slots[i].to) / 2) }} className="press absolute top-3.5 -ml-4.25 grid h-8 w-8.5 place-items-center rounded-[10px]" onClick={() => onJoin(i + 1)}><Icon of={X} size={18} bold /></button>
        ))}
      </Line>
      <Hours times={slots.map(({ to }) => to)} className="top-full mt-2.75" clock={clock} />
    </div>
  )
}

/** Le ore scritte sopra e sotto i blocchi, ognuna in mezzo al suo bordo. */
const Hours = ({ times, className, clock }: { readonly times: readonly number[]; readonly className: string; readonly clock: (time: number) => string }) => (
  <div className={cn('absolute inset-x-0 h-4.25 text-[17px] leading-none font-semibold', className)}>
    {apart(times, APART, EDGE).map((place, i) => <span key={i} style={{ left: at(place) }} className="absolute flex w-0 justify-center whitespace-nowrap">{clock(times[i])}</span>)}
  </div>
)
