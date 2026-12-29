// I suoni del gioco: uno solo per tutta la pagina, perché il motore dei suoni resta acceso fra il menu e il negozio.
import { createSounds } from '@/audio'
import type { Sounds } from '@/shared/sounds'
import { keptVolumes } from './settings/volumes'

export const sounds: Sounds = createSounds()
// i volumi scelti l'altra volta valgono dal primo suono (SC-155); chi prepara la pagina sul sito un browser non ce l'ha
if (typeof window !== 'undefined') sounds.volumes(keptVolumes().now)

/** Il browser è muto fino al primo clic o tasto (AS-117). Si ascoltano anche i seguenti: se il motore si è fermato, riparte. */
export function wakeOnTouch(sounds: Sounds): () => void {
  const wake = (): void => sounds.wake()
  // `capture`: anche un clic che un pulsante tiene per sé
  window.addEventListener('pointerdown', wake, { capture: true })
  window.addEventListener('keydown', wake, { capture: true })
  return () => {
    window.removeEventListener('pointerdown', wake, { capture: true })
    window.removeEventListener('keydown', wake, { capture: true })
  }
}

/**
 * Prima del negozio, dall'accesso al menu: il primo clic accende il motore, e i suoni si preparano lì. *Perché:* preparati solo al primo clic nel
 * negozio, i primi si perderebbero. A pagina nascosta il motore si ferma (AS-116); nel negozio ci pensa chi apre la partita.
 */
export function prepareSounds(sounds: Sounds): () => void {
  const stop = wakeOnTouch(sounds), look = (): void => sounds.hush(document.hidden ? 'all' : 'none')
  document.addEventListener('visibilitychange', look)
  return () => {
    stop()
    document.removeEventListener('visibilitychange', look)
  }
}
