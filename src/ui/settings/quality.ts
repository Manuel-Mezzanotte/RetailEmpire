// La qualità grafica che ha scelto chi gioca (SC-154): resta in questo browser, come la lingua. Un portatile lento e un computer potente ne vogliono di diverse.
import { useSyncExternalStore } from 'react'
import type { World } from '@/shared/world'
import { report } from '../report'

export type Quality = Parameters<World['settings']>[0]['quality']
export const QUALITIES = ['low', 'medium', 'high'] as const satisfies readonly Quality[]
/** Come si chiama la scelta nella memoria del browser. */
const KEEP = 'quality'
/** Si parte da «Media» (AS-135). */
const FIRST: Quality = 'medium'

/** Ciò che era scritto nel browser. Quello che non si capisce vale come la prima volta. */
export const qualityFrom = (written: string | null): Quality => QUALITIES.find((one) => one === written) ?? FIRST

let now: Quality | null = null
const listeners = new Set<() => void>()

function remembered(): Quality {
  try {
    return qualityFrom(localStorage.getItem(KEEP))
  } catch (error) {
    // un browser può vietare la sua memoria: allora si parte come la prima volta
    report(error)
    return FIRST
  }
}
const current = (): Quality => (now ??= remembered())

/** Cambia subito il negozio aperto, se ce n'è uno. */
export function setQuality(quality: Quality): void {
  now = quality
  try {
    localStorage.setItem(KEEP, quality)
  } catch (error) {
    // vale finché la pagina resta aperta
    report(error)
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useQuality = (): Quality => useSyncExternalStore(subscribe, current, () => FIRST)
