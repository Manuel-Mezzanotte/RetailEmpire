// I volumi (AS-110, SC-155): conti puri. Ognuno regola una cosa sola, così chi gioca spegne solo ciò che gli dà fastidio (decisione 82).
import { VOLUMES, type SoundName, type VolumeName, type Volumes } from '../shared/sounds'

/** Da dove si parte. */
export const FIRST_VOLUMES: Volumes = { all: 60, music: 40, notices: 50, tills: 40, door: 40, steps: 40, voices: 40, work: 40, outside: 40, buttons: 40 }
/** «Tutto a zero». */
export const NO_VOLUMES: Volumes = { all: 0, music: 0, notices: 0, tills: 0, door: 0, steps: 0, voices: 0, work: 0, outside: 0, buttons: 0 }

/** Quale volume regola ogni suono. */
export const VOLUME_OF: Readonly<Record<SoundName, Exclude<VolumeName, 'all' | 'music'>>> = {
  warning: 'notices', urgent: 'notices', levelUp: 'notices', scanner: 'tills', sale: 'tills', entranceDoor: 'door', shopOpen: 'door', shopClose: 'door', steps: 'steps', chatter: 'voices',
  shelf: 'work', coolerDoor: 'work', crate: 'work', build: 'work', ready: 'work', truck: 'outside', button: 'buttons', tablet: 'buttons', place: 'buttons', denied: 'buttons', construction: 'buttons',
}
/** Che cosa si sente quando si lascia la sua barra (SC-155). La musica arriva nella fase 4. */
export const SAMPLES: Readonly<Record<Exclude<VolumeName, 'music'>, SoundName>> = {
  all: 'sale', notices: 'warning', tills: 'scanner', door: 'entranceDoor', steps: 'steps', voices: 'chatter', work: 'shelf', outside: 'truck', buttons: 'button',
}

/**
 * Chi gioca sposta una barra. Se «Generale» è a zero e se ne alza un'altra, «Generale» torna da dove si parte. *Perché:* dopo «Tutto a zero» basta
 * alzare la sola cosa che si vuole sentire; se no non si sentirebbe niente, e sembrerebbe un guasto.
 */
export const turnVolume = (volumes: Volumes, which: VolumeName, to: number): Volumes =>
  ({ ...volumes, ...(which !== 'all' && to > 0 && volumes.all === 0 ? { all: FIRST_VOLUMES.all } : {}), [which]: to })

/** I volumi che questo browser si era tenuto da parte. Quelli che non c'erano ancora, o che non si capiscono, partono come la prima volta: così una fase può aggiungerne altri. */
export function volumesFrom(saved: unknown): Volumes {
  const kept = typeof saved === 'object' && saved !== null ? saved as Readonly<Partial<Record<VolumeName, unknown>>> : {}
  return Object.fromEntries(VOLUMES.map((which) => {
    const value = kept[which]
    return [which, typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.min(100, Math.max(0, value))) : FIRST_VOLUMES[which]]
  })) as Record<VolumeName, number>
}
