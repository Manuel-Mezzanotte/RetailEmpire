'use client'

import { CloudOff } from 'lucide-react'
import type { SavesState } from '@/save/client'
import { saves as texts } from '@/text'
import { useTexts } from '../language'
import { Icon } from '../parts/icon'
import { realMoment } from './copies'

/** Accanto all'ingranaggio, finché una copia resta «Da sincronizzare» (SC-31). Passandoci sopra si legge l'ora dell'ultimo salvataggio confermato. */
export function Cloud({ word, savedAt }: SavesState) {
  const { page, state } = useTexts(texts), name = state.words.unsynced
  if (word !== 'unsynced') return null
  return (
    <span role="img" aria-label={name} title={savedAt ? `${name}\n${page.words.last(realMoment(savedAt))}` : name} className="tile grid h-9.5 w-10 place-items-center rounded-[13px] text-bar-warning">
      <Icon of={CloudOff} />
    </span>
  )
}
