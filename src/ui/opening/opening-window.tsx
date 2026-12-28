'use client'

import { useRef, useState } from 'react'
import type { OpeningPage } from '@/shared/pages/opening'
import { bars, sayCard } from '@/text'
import { CommandButton } from '../game/command-button'
import type { Open, Skipping } from '../game/controls'
import { usePage, useShop } from '../game/shop'
import { useLanguage, useTexts } from '../language'
import { Card } from '../parts/card'
import { useOwnFocus } from '../parts/focus'
import { DayHours, Hours, useWeek } from './hours'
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

/** Il titolo è la riga dello stato: dice fino a quando vale, e cambia appena si preme il pulsante (SC-134). */
function Opened({ page, week, onDay }: { readonly page: OpeningPage; readonly week: Week; readonly onDay: (day: number) => void }) {
  const { controls } = useShop(), { buttons } = useTexts(bars).opening, box = useRef<HTMLElement>(null), { says, can } = page
  useOwnFocus(box)
  return (
    <Card
      ref={box} tabIndex={-1} name={sayCard(says, useLanguage())} onClose={() => controls.close()}
      className="pointer-events-auto w-drop starting:translate-x-0 starting:-translate-y-3"
      // in fondo, fermo: in una finestra bassa scorrono gli orari, e il salto si vede sempre
      bottom={can.skip?.code !== 'impossible' && <Skip page={page} />}
    >
      <div className="flex flex-col gap-4">
        <div>
          {/* Invio apre, ma non chiude: premuto due volte per sbaglio farebbe tutte e due le cose */}
          <CommandButton command={{ do: 'shop.open' }} can={can.open} main>{buttons.open}</CommandButton>
          <CommandButton command={{ do: 'shop.close' }} can={can.close} tone="quiet">{buttons.close}</CommandButton>
        </div>
        <Hours at={page.at} week={week} onDay={onDay} />
      </div>
    </Card>
  )
}
