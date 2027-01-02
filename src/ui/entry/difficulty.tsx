'use client'

import { cn } from 'cn'
import { Hourglass, Tag, Wallet } from 'lucide-react'
import { useRef } from 'react'
import { DIFFICULTIES, WHOLE } from '@/catalog'
import type { NewGame } from '@/shared/envelopes'
import { entry, format } from '@/text'
import { useLanguage, useTexts } from '../language'
import { Icon } from '../parts/icon'
import { Info } from '../parts/info'
import { PickOne } from './pick-one'

type Difficulty = NewGame['difficulty']
const ALL = ['easy', 'normal', 'hard'] as const satisfies readonly Difficulty[]
/** Ciò che cambia, e nient'altro (PA-24), nell'ordine in cui si legge. */
const CHANGES = [['patience', Hourglass], ['bills', Wallet], ['prices', Tag]] as const

/** Le tre difficoltà (PA-24), e accanto la ⓘ che dice che cosa cambia (SC-189). Dopo «Crea partita» non si tocca più. */
export function PickDifficulty({ chosen, onPick }: { readonly chosen: Difficulty; readonly onPick: (difficulty: Difficulty) => void }) {
  const { words } = useTexts(entry).newGame, row = useRef<HTMLDivElement>(null)
  return (
    <div ref={row} className="grid grid-cols-[minmax(0,1fr)_44px] gap-2.75 pb-1.5 *:min-w-0">
      <PickOne
        label={words.difficulty} chosen={chosen} onPick={onPick} className="grid grid-cols-3 gap-2.75"
        options={ALL.map((value) => ({ value, name: words.levels[value] }))} look="press h-11.5 rounded-[14px] text-lg short:h-[calc(38px+var(--grow)*.036)] low:text-[17px] low:[--thick:5px]"
      >
        {({ name }) => name}
      </PickOne>
      <Info about={words.difficulty} above={row} className="h-11.5 w-full short:h-[calc(38px+var(--grow)*.036)] low:[--thick:5px]"><Changes chosen={chosen} /></Info>
    </div>
  )
}

/** I numeri di PA-25, detti in percentuale: quanto più o quanto meno del Medio. */
function Changes({ chosen }: { readonly chosen: Difficulty }) {
  const { words } = useTexts(entry).newGame, { percentChange } = format[useLanguage()]
  return (
    <table className="w-140 table-fixed text-lg leading-none narrow:text-[17px]">
      <colgroup><col className="w-[39%]" /></colgroup>
      <thead>
        <tr className="h-12 low:h-10">
          <td />
          {ALL.map((one) => <th key={one} scope="col" className="strong p-0"><span className={cn('block rounded-[11px] py-2.25', one === chosen && 'chosen')}>{words.levels[one]}</span></th>)}
        </tr>
      </thead>
      <tbody>
        {CHANGES.map(([what, icon]) => (
          <tr key={what} className="h-12.5 border-t-2 border-t-[#e3ecf2] low:h-10.5">
            <th scope="row" className="text-left font-semibold whitespace-nowrap"><span className="flex items-center gap-2.75"><Icon of={icon} size={21} />{words.changes[what]}</span></th>
            {ALL.map((one) => {
              const more = DIFFICULTIES[one][what] - WHOLE
              return <td key={one} className="p-0 text-center">{more === 0 ? <span className="text-muted-foreground">{words.usual}</span> : <b className="strong text-xl">{percentChange(more)}</b>}</td>
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
