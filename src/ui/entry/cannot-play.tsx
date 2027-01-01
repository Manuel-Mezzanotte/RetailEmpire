'use client'

import { useEffect, useState } from 'react'
import { entry } from '@/text'
import { useTexts } from '../language'
import { FullScreenNotice, SmallWindowNotice } from '../parts/full-screen-notice'
import { prepareSounds, sounds } from '../sounds'
import { browserCanPlay, useFingers } from './can-play'

/** Che cosa impedisce di giocare da qui (SC-26): prima ciò che non si può cambiare, per ultima la finestra troppo piccola. Se niente lo impedisce, qui si preparano già i suoni, e il primo clic li accende (AS-117). */
export function CannotPlay() {
  const { words } = useTexts(entry).cannotPlay, fingers = useFingers(), [able] = useState(browserCanPlay), plays = able && !fingers
  useEffect(() => (plays ? prepareSounds(sounds) : undefined), [plays])
  if (fingers) return <FullScreenNotice title={words.touch} />
  if (!able) return <FullScreenNotice title={words.browser}>{words.another}</FullScreenNotice>
  return <SmallWindowNotice />
}
