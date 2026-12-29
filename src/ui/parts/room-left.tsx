'use client'

import type { SpaceLeft } from '@/shared/pages/stockroom'
import { tablet } from '@/text'
import { useTexts } from '../language'
import { FillBar } from './fill-bar'
import { Info } from './info'

/** Quanto posto resta negli scaffali del retro: in «Magazzino» (SC-80) e nella scheda dello scarico (SC-59). Nella barra, la parte piena è la merce. */
export function RoomLeft({ room: { free, space } }: { readonly room: SpaceLeft }) {
  const { info, words } = useTexts(tablet).products
  if (space === 0) return <p className="flex min-h-9 shrink-0 items-center">{words.noRacks}</p>
  return (
    <div className="flex min-h-9 min-w-0 shrink-0 items-center gap-3">
      <FillBar value={space - free} of={space} className="w-52.5 min-w-8 flex-1" />
      {/* se lo spazio è poco si stringe la barra, e il testo resta su una riga */}
      <p className="strong shrink-0 text-lg">{words.roomLeft({ free, space })}</p>
      <span className="flex"><Info about={words.room}>{info.room}</Info></span>
    </div>
  )
}
