'use client'

import { useRef, useState } from 'react'
import type { OpeningPage } from '@/shared/pages/opening'
import { sayCard } from '@/text'
import type { Open, Skipping } from '../game/controls'
import { usePage, useShop } from '../game/shop'
import { useLanguage } from '../language'
import { Card } from '../parts/card'
import { useOwnFocus } from '../parts/focus'
import { Board } from './board'
import { DayHours } from './day'
import { Hours, useWeek } from './hours'
import { Skip } from './skip'
import { Running, Skipped } from './skipped'
import type { Week } from './slots'

interface OpeningWindowProps extends Pick<Extract<Open, { is: 'opening' }>, 'show'> {
  /** Il salto che si sta facendo. */
  readonly skipping: Skipping | null
}

/** «Apertura» (SC-133): scende dallo stato del negozio, nella barra in alto. Durante un salto, e dopo, la stessa finestrella dice com'è andata (SC-137). */
export function OpeningWindow({ show, skipping }: OpeningWindowProps) {
  if (skipping) return <Running skipping={skipping} />
  return show === 'skipped' ? <Skipped /> : <Opening />
}

function Opening() {
  const page = usePage<OpeningPage>(useShop(), { page: 'opening' })
  return page && <Ready page={page} />
}
function Ready({ page }: { readonly page: OpeningPage }) {
  const [day, setDay] = useState<number | null>(null), [week, change] = useWeek(page.week)
  // il giorno scelto prende il posto della settimana: due riquadri insieme non ci sono mai (SC-03)
  return day === null ? <Opened page={page} week={week} onDay={setDay} /> : <DayHours week={week} onChange={change} day={day} onBack={() => setDay(null)} />
}

/** Il nome è la riga dello stato: dice fino a quando vale, e cambia appena si preme il pulsante (SC-134). A vederla è il cartello. */
function Opened({ page, week, onDay }: { readonly page: OpeningPage; readonly week: Week; readonly onDay: (day: number) => void }) {
  const box = useRef<HTMLElement>(null)
  useOwnFocus(box)
  return (
    <Card
      ref={box} tabIndex={-1} name={sayCard(page.says, useLanguage())} width="opening" head={<Board page={page} />}
      className="pointer-events-auto starting:translate-x-0 starting:-translate-y-3"
      // in fondo, fermo: in una finestra bassa scorrono gli orari, e il salto si vede sempre
      bottom={page.can.skip?.code !== 'impossible' && <Skip page={page} />}
    >
      <Hours now={page.at} week={week} onDay={onDay} />
    </Card>
  )
}
