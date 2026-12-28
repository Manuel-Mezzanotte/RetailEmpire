'use client'

import { useId, useState } from 'react'
import type { OpeningPage, SkipChoice } from '@/shared/pages/opening'
import { bars, format, sayReason } from '@/text'
import { CommandButton } from '../game/command-button'
import { useLanguage, useTexts } from '../language'
import { Segments } from '../parts/segments'

/** Il salto (SC-136): a che ora, che cosa succede intanto, e il pulsante. Se non si può, al posto delle ore c'è il perché (PA-85). */
export function Skip({ page: { can: { skip }, skips, tasks } }: { readonly page: OpeningPage }) {
  const language = useLanguage(), { buttons, words } = useTexts(bars).opening, id = useId(), [before, choose] = useState<SkipChoice['before']>(0)
  // passata l'ora che si era scelta si torna a quella di apertura, che è sempre la prima
  const chosen = skips.find((one) => one.before === before && !one.passed) ?? skips.at(0)
  if (skip || !chosen) {
    return (
      <section className="flex flex-col items-start gap-2">
        {skip && skip.code !== 'impossible' && <p id={id} className="text-muted-foreground">{sayReason(skip, language)}</p>}
        <CommandButton tone="quiet" command={null} can={skip} whyIn={id}>{buttons.cannotSkip}</CommandButton>
      </section>
    )
  }
  const { at, days, crates, parcels, toBuild } = chosen
  return (
    <section className="flex flex-col items-start gap-2">
      <div className="flex items-center gap-2">
        <h3 className="font-semibold">{words.skipTo}</h3>
        <Segments
          label={words.skipTo} chosen={chosen.before} onChoose={choose}
          all={skips.map((one) => ({ id: one.before, name: format[language].hour(one.at), why: one.passed ? sayReason({ code: 'skip.passed' }, language) : null }))}
        />
      </div>
      {crates + parcels > 0 && <p>{words.arriving({ crates, parcels })}</p>}
      {toBuild > 0 && <p>{words.toBuild({ toBuild })}</p>}
      {tasks > 0 && <p>{words.tasks({ tasks })}</p>}
      <CommandButton tone="quiet" command={{ do: 'time.skip', before: chosen.before }} can={null}>{buttons.skip({ at, days })}</CommandButton>
    </section>
  )
}
