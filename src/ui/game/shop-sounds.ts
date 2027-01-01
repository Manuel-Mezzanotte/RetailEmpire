'use client'

import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react'
import type { Sounds } from '@/shared/sounds'

type Hush = Parameters<Sounds['hush']>[0]

interface Quiet {
  readonly skipping: boolean
  readonly paused: boolean
  /** Il tablet è aperto: anche il manuale sta lì. */
  readonly tablet: boolean
}
/** Che cosa tace adesso (AS-116). */
export const hushOf = ({ hidden, skipping, paused, tablet }: Quiet & { readonly hidden: boolean }): Hush => (hidden || skipping ? 'all' : paused ? 'shop' : tablet ? 'half' : 'none')

/** Ciò che i suoni devono sapere della schermata: che cosa tace, e quando si sale di livello. */
export function useShopSounds(sounds: Sounds, quiet: Quiet, reached: object | null): void {
  const hidden = useSyncExternalStore(watchHidden, () => document.hidden, () => false), hush = hushOf({ ...quiet, hidden })
  // prima degli altri effetti: un avviso che arriva insieme alla pausa la deve già trovare
  useLayoutEffect(() => sounds.hush(hush), [sounds, hush])
  useEffect(() => { if (reached) sounds.play('levelUp') }, [sounds, reached])
}
function watchHidden(tell: () => void): () => void {
  document.addEventListener('visibilitychange', tell)
  return () => document.removeEventListener('visibilitychange', tell)
}
