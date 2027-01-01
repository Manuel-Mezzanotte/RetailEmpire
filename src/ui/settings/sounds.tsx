'use client'

import { BellRing, Undo2, UsersRound, Volume2, VolumeX } from 'lucide-react'
import type { ReactNode } from 'react'
import { FIRST_VOLUMES, NO_VOLUMES } from '@/audio'
import { VOLUMES, type Sounds, type VolumeName } from '@/shared/sounds'
import { entry } from '@/text'
import { useTexts } from '../language'
import { Back, PageName } from '../parts/back'
import { Button } from '../parts/button'
import { Icon } from '../parts/icon'
import { Info } from '../parts/info'
import { Photo } from '../parts/picture'
import { Fader } from './fader'
import { keepVolumes, noted, pressed, turned, useVolumes, type KeptVolumes } from './volumes'

/** I cursori di oggi, nell'ordine di SC-155. La musica arriva con la fase 4: fino ad allora un suo cursore non farebbe niente. */
const SHOWN = VOLUMES.filter((which): which is Shown => which !== 'music')
type Shown = Exclude<VolumeName, 'music'>
const PICTURES: Readonly<Record<Shown, ReactNode>> = {
  all: <Icon of={Volume2} size={58} />, tills: <Photo of="checkout" />, door: <Photo of="door" />, notices: <Icon of={BellRing} size={46} />,
  work: <Photo of="shelf" />, outside: <Photo of="truck" />, people: <Icon of={UsersRound} size={46} />,
}

interface SoundsPageProps {
  /** Chi suona: nel tablet i suoni della partita, dal menu quelli della pagina (`src/ui/sounds.ts`). Al negozio non si chiede altro. */
  readonly sounds: Pick<Sounds, 'volumes' | 'sample'>
}
/** «Suoni» (SC-155): i volumi uno accanto all'altro, come i cursori di un mixer. Valgono subito, e restano in questo browser. */
export function SoundsPage({ sounds }: SoundsPageProps) {
  const kept = useVolumes(), { buttons, words, names, what } = useTexts(entry).settings
  const keep = (next: KeptVolumes): void => {
    keepVolumes(next)
    sounds.volumes(next.now)
  }
  return (
    <PageName value={words.sounds}>
      <div className="flex h-full flex-col gap-3.5 low:gap-2.5">
        <header className="flex min-h-10.5 shrink-0 items-center gap-2.5 low:min-h-9.5">
          <Back />
          <h2 className="strong ml-1 text-[27px] leading-none low:text-[22px]">{words.sounds}</h2>
          <Info about={words.sounds}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              {SHOWN.map((which) => <div key={which} className="contents"><dt className="font-semibold whitespace-nowrap">{names.words[which]}</dt><dd>{what.words[which]}</dd></div>)}
            </dl>
          </Info>
          <div className="ml-auto flex gap-2.5">
            <Button icon={Undo2} onClick={() => keep({ ...noted(kept), now: FIRST_VOLUMES })}>{buttons.firstVolumes}</Button>
            <Button icon={VolumeX} onClick={() => keep({ ...noted(kept), now: NO_VOLUMES })}>{buttons.allOff}</Button>
          </div>
        </header>
        <ul className="grid min-h-0 flex-1 grid-cols-[1.35fr_repeat(6,minmax(0,1fr))] grid-rows-[minmax(0,1fr)] gap-3.25 low:gap-2">
          {SHOWN.map((which) => {
            const name = names.words[which]
            return (
              <Fader
                key={which} name={name} picture={PICTURES[which]} value={kept.now[which]} main={which === 'all'}
                onTurn={(to) => keep(turned(kept, which, to))}
                onLeave={() => {
                  keepVolumes(noted(kept))
                  sounds.sample(which)
                }}
                muteLabel={kept.now[which] > 0 ? words.turnOff({ name }) : words.turnOn({ name })}
                onMute={() => {
                  keep(pressed(kept, which))
                  // riacceso, si sente subito quanto è forte
                  if (kept.now[which] === 0) sounds.sample(which)
                }}
              />
            )
          })}
        </ul>
      </div>
    </PageName>
  )
}
