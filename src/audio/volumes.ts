// I volumi (AS-110, SC-155): conti puri. Ognuno regola una cosa sola, così chi gioca spegne solo ciò che gli dà fastidio (decisione 82).
import { VOLUMES, type SoundName, type VolumeName, type Volumes } from '../shared/sounds'

/** Da dove si parte. */
export const FIRST_VOLUMES: Volumes = { all: 60, tills: 40, door: 40, notices: 50, work: 40, outside: 40, people: 40, music: 40 }
/** «Tutto a zero». */
export const NO_VOLUMES: Volumes = { all: 0, tills: 0, door: 0, notices: 0, work: 0, outside: 0, people: 0, music: 0 }

/** Quale volume regola ogni suono. «Gente» regola il brusio, «Musica» i brani della fase 4. */
export const VOLUME_OF: Readonly<Record<SoundName, Exclude<VolumeName, 'all' | 'people' | 'music'>>> = {
  scanner: 'tills', sale: 'tills', entranceDoor: 'door', shopOpen: 'door', shopClose: 'door', warning: 'notices', urgent: 'notices', levelUp: 'notices',
  build: 'work', ready: 'work', place: 'work', denied: 'work', truckArrive: 'outside', truckLeave: 'outside',
}
/** Che cosa si sente quando si lascia la sua barra (SC-155). Per «Gente» è il brusio. */
export const SAMPLES: Readonly<Record<Exclude<VolumeName, 'people' | 'music'>, SoundName>> = {
  all: 'sale', tills: 'scanner', door: 'entranceDoor', notices: 'warning', work: 'build', outside: 'truckArrive',
}

/**
 * Chi gioca sposta una barra. Se «Generale» è a zero e se ne alza un'altra, «Generale» torna da dove si parte. *Perché:* dopo «Tutto a zero» basta
 * alzare la sola cosa che si vuole sentire; se no non si sentirebbe niente, e sembrerebbe un guasto.
 */
export const turnVolume = (volumes: Volumes, which: VolumeName, to: number): Volumes =>
  ({ ...volumes, ...(which !== 'all' && to > 0 && volumes.all === 0 ? { all: FIRST_VOLUMES.all } : {}), [which]: to })

/**
 * I volumi che questo browser si era tenuto da parte. Quelli che non ci sono più si lasciano perdere; quelli che non c'erano ancora, o che non si
 * capiscono, partono come la prima volta. Chi aveva tutto a zero però trova a zero anche quelli nuovi: aveva chiesto silenzio.
 */
export function volumesFrom(saved: unknown): Volumes {
  const kept = typeof saved === 'object' && saved !== null ? saved as Readonly<Partial<Record<VolumeName, unknown>>> : {}
  const known = VOLUMES.map((which) => kept[which]).filter((value) => value !== undefined), missing = known.length && known.every((value) => value === 0) ? NO_VOLUMES : FIRST_VOLUMES
  return Object.fromEntries(VOLUMES.map((which) => {
    const value = kept[which]
    return [which, typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.min(100, Math.max(0, value))) : missing[which]]
  })) as Record<VolumeName, number>
}
