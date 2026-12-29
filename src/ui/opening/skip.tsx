'use client'

import { ListChecks, Package, SkipForward, Wrench, type LucideIcon } from 'lucide-react'
import { useId, useState } from 'react'
import type { OpeningPage, SkipChoice } from '@/shared/pages/opening'
import { bars, format, sayReason } from '@/text'
import { CommandButton } from '../game/command-button'
import { useLanguage, useTexts } from '../language'
import { Icon } from '../parts/icon'
import { Picture } from '../parts/picture'
import { TileButton } from '../parts/tile'
import { isDark, Sky } from './sky'
import { minuteOf } from './slots'

/** Il salto (SC-136): le quattro ore con il loro cielo, accanto che cosa succede intanto, e il pulsante. Se non si può, al posto delle ore c'è il perché (PA-85). */
export function Skip({ page: { can: { skip }, skips, tasks } }: { readonly page: OpeningPage }) {
  const language = useLanguage(), { buttons, words } = useTexts(bars).opening, id = useId(), [before, choose] = useState<SkipChoice['before']>(0)
  // passata l'ora che si era scelta si torna a quella di apertura, che è sempre la prima
  const chosen = skips.find((one) => one.before === before && !one.passed) ?? skips.at(0)
  if (skip || !chosen) {
    return (
      <section aria-label={buttons.cannotSkip} className="grid gap-2.5 pb-1.5">
        {skip && skip.code !== 'impossible' && <p id={id} className="text-center leading-tight text-balance text-muted-foreground">{sayReason(skip, language)}</p>}
        <CommandButton wide icon={SkipForward} command={null} can={skip} whyIn={id}>{buttons.cannotSkip}</CommandButton>
      </section>
    )
  }
  const { at, days, crates, parcels, toBuild } = chosen
  return (
    <section aria-label={words.skipTo} className="grid gap-2.5 pb-1.5">
      <div className="mb-1.5 grid grid-cols-[repeat(4,1fr)_164px] low:grid-cols-[repeat(4,1fr)_212px] gap-2.25">
        {/* la prima è quella di apertura: qui si leggono dalla più vicina, come le lancette */}
        {skips.toReversed().map((one) => {
          const minute = minuteOf(one.at)
          return (
            <TileButton key={one.before} chosen={one === chosen} why={one.passed ? sayReason({ code: 'skip.passed' }, language) : null} onClick={() => choose(one.before)} className="p-1.25">
              <Picture className="h-13 rounded-[13px]">
                <Sky minute={minute} />
                <b className={`strong absolute bottom-1.5 left-2.25 text-lg leading-none ${isDark(minute) ? 'text-white' : 'text-[#1d2f4d]'}`}>{format[language].hour(one.at)}</b>
              </Picture>
            </TileButton>
          )
        })}
        <ul className="self-center pl-1.5 leading-[1.2] font-semibold">
          <Fact icon={Package}>{crates + parcels > 0 ? words.arriving({ crates, parcels }) : words.noArrivals}</Fact>
          {toBuild > 0 && <Fact icon={Wrench}>{words.toBuild({ toBuild })}</Fact>}
          <Fact icon={ListChecks}>{tasks > 0 ? words.tasks({ tasks }) : words.noTasks}</Fact>
        </ul>
      </div>
      <CommandButton wide icon={SkipForward} command={{ do: 'time.skip', before: chosen.before }} can={null}>{buttons.skip({ at, days })}</CommandButton>
    </section>
  )
}

const Fact = ({ icon, children }: { readonly icon: LucideIcon; readonly children: string }) => <li className="mt-1 flex items-start gap-2 first:mt-0"><Icon of={icon} size={19} /><span>{children}</span></li>
