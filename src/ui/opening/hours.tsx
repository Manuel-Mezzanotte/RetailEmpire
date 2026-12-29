'use client'

import { cn } from 'cn'
import { useState } from 'react'
import type { Time } from '@/shared/basics'
import { dayOf } from '@/shared/slots'
import { bars } from '@/text'
import { useShop } from '../game/shop'
import { useTexts } from '../language'
import { leaveAfterClick } from '../parts/button'
import { MIDNIGHT, minuteOf, type Week } from './slots'

/** Dove sta un'ora sulla linea del giorno. */
export const at = (time: number): string => `${(time / MIDNIGHT) * 100}%`
/** Le ore scritte sopra la linea. */
export const MARKS = [0, 360, 720, 1_080, 1_440] as const
/** «8», «8:30»: sul blocco di una fascia il posto è poco. */
const short = (time: number): string => `${Math.floor(time / 60)}${time % 60 ? `:${String(time % 60).padStart(2, '0')}` : ''}`
/** Un carattere e lo spazio intorno, in minuti sulla linea della settimana: dove le due ore non ci stanno il blocco resta senza, e si leggono aprendo il giorno. */
const LETTER = 29, AROUND = 30

/** Gli orari (SC-135): un giorno per riga, da 0 a 24 ore, con i blocchi verdi quando si è aperti. Oggi è giallo, con una linea sull'ora di adesso. Cliccandone uno si apre in grande. */
export function Hours({ now, week, onDay }: { readonly now: Time; readonly week: Week; readonly onDay: (day: number) => void }) {
  const { words } = useTexts(bars).opening, today = (dayOf(now) - 1) % week.length, minute = minuteOf(now)
  return (
    <div>
      <div aria-hidden className="mr-2 mb-1.75 ml-14.5 flex justify-between leading-none text-muted-foreground low:mb-1.25">{MARKS.map((time) => <span key={time} className="flex w-0 justify-center">{time / 60}</span>)}</div>
      <ul className="grid gap-1.75">
        {week.map((slots, i) => (
          <li key={i}>
            <button
              type="button"
              aria-current={i === today ? 'date' : undefined}
              data-chosen={i === today || undefined}
              aria-label={[words.day({ day: i + 1 }), ...(slots.length ? slots.map(words.slot) : [words.closed])].join(' ')}
              className="press grid h-8 w-full grid-cols-[40px_1fr] items-center gap-2 rounded-xl py-1 pr-2 pl-2.5 [--thick:4px]"
              onClick={(event) => {
                leaveAfterClick(event)
                onDay(i)
              }}
            >
              <b className="strong">{words.shortDay({ day: i + 1 })}</b>
              <Line className="h-5.5 rounded-[7px]">
                {slots.length === 0 && <span className="absolute inset-0 grid place-items-center leading-none font-normal text-muted-foreground">{words.closed}</span>}
                {slots.map(({ from, to }) => (
                  <span key={from} style={{ left: at(from), width: at(to - from) }} className="absolute inset-y-0 flex items-center justify-between rounded-[7px] bg-linear-to-b from-hours to-hours-low px-1 leading-none tracking-tight text-white shadow-[inset_0_2px_0_rgb(255_255_255/40%),0_1.5px_0_var(--color-hours-edge)]">
                    {(short(from) + short(to)).length * LETTER + AROUND <= to - from && <><span>{short(from)}</span><span>{short(to)}</span></>}
                  </span>
                ))}
                {i === today && <span style={{ left: at(minute) }} className="absolute -inset-y-1.5 -ml-px w-0.75 rounded-xs bg-foreground shadow-[0_0_0_1.5px_#fff]" />}
              </Line>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** La linea di un giorno: grigia dove si è chiusi, con un segno ogni sei ore. */
export const Line = ({ ref, className, children }: { readonly ref?: React.Ref<HTMLSpanElement>; readonly className?: string; readonly children: React.ReactNode }) => (
  <span ref={ref} className={cn('relative block bg-[#dbe6ee]', className)}>
    {MARKS.slice(1, -1).map((time) => <span key={time} style={{ left: at(time) }} className="absolute inset-y-0 w-px bg-[#c1d0dc]" />)}
    {children}
  </span>
)

/** Cambia l'orario. `place` è il riquadro da cui si è scelto: se le regole dicono di no, il perché si legge lì. */
export type Put = (next: Week, place: HTMLElement | null) => void
/** L'orario da far vedere, e come cambiarlo. Quello appena scelto si legge subito, e il giorno dopo parte da lì: le regole lo ripetono un attimo più tardi. Se dicono di no torna quello di prima. */
export function useWeek(week: Week): readonly [Week, Put] {
  const { controls } = useShop(), [mine, setMine] = useState<Week | null>(null)
  if (mine && JSON.stringify(mine) === JSON.stringify(week)) setMine(null)
  return [
    mine ?? week,
    (next, place) => {
      if (!place) return
      setMine(next)
      controls.give({ do: 'shop.hours', week: next }, place.getBoundingClientRect(), (done) => { if (!done) setMine((now) => (now === next ? null : now)) })
    },
  ]
}
