// I volumi che chi gioca ha scelto (SC-155, decisione 82): restano in questo browser, come la lingua.
import { useSyncExternalStore } from 'react'
import { FIRST_VOLUMES, turnVolume, volumesFrom } from '@/audio'
import { VOLUMES, type VolumeName, type Volumes } from '@/shared/sounds'
import { report } from '../report'

const KEEP = 'volumes'

export interface KeptVolumes {
  readonly now: Volumes
  /** Quanto si sentiva ognuno prima di spegnerlo: ripremendo il suo tasto torna lì, anche il giorno dopo. */
  readonly before: Volumes
}

const FIRST: KeptVolumes = { now: FIRST_VOLUMES, before: FIRST_VOLUMES }
let kept: KeptVolumes | null = null
const listeners = new Set<() => void>()

/** Ciò che era scritto nel browser. Quello che non si capisce parte come la prima volta. */
export function keptFrom(written: string | null): KeptVolumes {
  const saved: unknown = written === null ? null : JSON.parse(written)
  return typeof saved === 'object' && saved !== null ? { now: volumesFrom('now' in saved ? saved.now : null), before: volumesFrom('before' in saved ? saved.before : null) } : FIRST
}
function remembered(): KeptVolumes {
  try {
    return keptFrom(localStorage.getItem(KEEP))
  } catch (error) {
    // un browser può vietare la sua memoria: allora si parte come la prima volta
    report(error)
    return FIRST
  }
}
export const keptVolumes = (): KeptVolumes => (kept ??= remembered())

export function keepVolumes(next: KeptVolumes): void {
  kept = next
  try {
    localStorage.setItem(KEEP, JSON.stringify(next))
  } catch (error) {
    // valgono finché la pagina resta aperta
    report(error)
  }
  for (const listener of listeners) listener()
}

/** Si segna quanto si sente ognuno adesso: è lì che si torna dopo averlo spento. Chi è già a zero tiene il numero di prima. */
export const noted = ({ now, before }: KeptVolumes): KeptVolumes =>
  ({ now, before: Object.fromEntries(VOLUMES.map((which) => [which, now[which] || before[which]])) as Record<VolumeName, number> })
/** Un volume cambiato. Se dopo «Tutto a zero» se ne alza uno, «Generale» si riaccende con lui (`turnVolume`), e torna dove lo teneva chi gioca: chi l'aveva a 20 non deve ritrovarlo a 60. */
export function turned({ now, before }: KeptVolumes, which: VolumeName, to: number): KeptVolumes {
  const next = turnVolume(now, which, to), isBack = which !== 'all' && now.all === 0 && next.all > 0
  return { before, now: isBack ? { ...next, all: before.all || next.all } : next }
}
/** Il tasto sotto un cursore: lo spegne, o gli rimette il numero di prima. */
export function pressed(kept: KeptVolumes, which: VolumeName): KeptVolumes {
  const { now, before } = noted(kept)
  return turned({ now, before }, which, now[which] > 0 ? 0 : before[which] || FIRST_VOLUMES[which])
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useVolumes = (): KeptVolumes => useSyncExternalStore(subscribe, keptVolumes, () => FIRST)
