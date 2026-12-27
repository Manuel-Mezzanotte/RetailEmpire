'use client'

import { Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Time } from '@/shared/basics'
import { dayOf } from '@/shared/slots'
import { bars, type Language } from '@/text'
import { useShop } from '../game/shop'
import { useKeys } from '../keys'
import { useLanguage, useTexts } from '../language'
import { CameFrom } from '../parts/back'
import { Button, IconButton, leaveAfterClick } from '../parts/button'
import { Card } from '../parts/card'
import { useOwnFocus } from '../parts/focus'
import { Segments } from '../parts/segments'
import { PickTime } from './pick-time'
import { ALWAYS, endsOf, kindOf, slotsToStart, startsOf, withOneMore, type Slots, type Week } from './slots'

/** «08:00–13:00», «24 ore», «chiuso». */
function inWords(slots: Slots, language: Language): readonly string[] {
  const { words } = bars[language].opening, kind = kindOf(slots)
  return kind === 'slots' ? slots.map(words.slot) : [words[kind]]
}

/** Gli orari (SC-133): un giorno per riga. Cliccandone uno si cambia. */
export function Hours({ at, week, onDay }: { readonly at: Time; readonly week: Week; readonly onDay: (day: number) => void }) {
  const { words } = useTexts(bars).opening, language = useLanguage(), today = (dayOf(at) - 1) % week.length
  return (
    <div>
      <h3 className="font-semibold">{words.hours}</h3>
      <ul className="mt-1">
        {week.map((slots, i) => (
          <li key={i}>
            <button
              type="button"
              aria-current={i === today ? 'date' : undefined}
              className="-mx-2 flex min-h-8 w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left transition-colors hover:bg-accent aria-[current=date]:font-semibold"
              onClick={(event) => {
                leaveAfterClick(event)
                onDay(i)
              }}
            >
              <span>{words.day({ day: i + 1 })}</span>
              <span className="flex gap-3 text-sm tabular-nums">{inWords(slots, language).map((text) => <span key={text}>{text}</span>)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface DayHoursProps {
  readonly week: Week
  readonly onChange: Put
  /** Quale giorno: 0 è lunedì. */
  readonly day: number
  readonly onBack: () => void
}
/** Un giorno (SC-135): «Chiuso», le sue fasce o «24 ore». Ogni scelta vale subito (PA-66). */
export function DayHours({ week, onChange, day, onBack }: DayHoursProps) {
  const { controls } = useShop(), { buttons, words } = useTexts(bars).opening, box = useRef<HTMLElement>(null)
  const slots = week[day], kind = kindOf(slots), more = withOneMore(slots), [before, remember] = useState<Slots | null>(null), last = slots.length === 1
  const change = (next: Slots): void => onChange(week.with(day, next), box.current)
  const set = (i: number, side: 'from' | 'to', time: number): void => change(slots.with(i, { ...slots[i], [side]: time }))
  useOwnFocus(box)
  // Esc riporta alla settimana, e un'altra volta chiude tutto
  useKeys('confirm', ({ key }) => {
    if (key === 'Escape') onBack()
    return key === 'Escape'
  })
  return (
    <CameFrom value={{ name: words.hours, go: onBack }}>
      <Card ref={box} tabIndex={-1} name={words.day({ day: day + 1 })} onClose={() => controls.close()} className="pointer-events-auto w-drop starting:translate-x-0 starting:opacity-100">
        <div className="flex flex-col gap-3">
          <Segments
            label={words.day({ day: day + 1 })} chosen={kind}
            all={[{ id: 'closed', name: buttons.closed }, { id: 'slots', name: buttons.slots }, { id: 'always', name: buttons.always }]}
            onChoose={(next) => {
              if (next === kind) return
              // chi ci ripensa ritrova le fasce che aveva
              if (kind === 'slots') remember(slots)
              change({ closed: [], slots: before ?? slotsToStart(week), always: ALWAYS }[next])
            }}
          />
          {kind === 'slots' && (
            <ul className="flex flex-col gap-2">
              {slots.map((slot, i) => (
                <li key={i} className="flex items-center gap-2">
                  {words.from}<PickTime label={words.from} value={slot.from} all={startsOf(slots, i)} onPick={(time) => set(i, 'from', time)} />
                  {words.to}<PickTime label={words.to} value={slot.to} all={endsOf(slots, i)} onPick={(time) => set(i, 'to', time)} />
                  {/* tolta l'ultima il giorno sarebbe chiuso: per quello c'è il suo pulsante */}
                  {!last && <IconButton icon={X} label={words.remove(slot)} onClick={() => change(slots.toSpliced(i, 1))} />}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            {kind === 'slots' && more && <Button tone="quiet" size="small" icon={Plus} onClick={() => change(more)}>{buttons.addSlot}</Button>}
            <span className="ml-auto">
              <Button
                tone="quiet" size="small"
                onClick={() => {
                  onChange(week.map(() => slots), box.current)
                  onBack()
                }}
              >
                {buttons.copy}
              </Button>
            </span>
          </div>
        </div>
      </Card>
    </CameFrom>
  )
}

/** Cambia l'orario. `place` è il riquadro da cui si è scelto: se le regole dicono di no, il perché si legge lì. */
type Put = (next: Week, place: HTMLElement | null) => void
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
